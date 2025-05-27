import { Separator } from "@/components/ui/separator"
import { useCollection } from "@/context/admin/collection-provider"
import { fetchSheetUser } from "@/mutations/admin/collections/fetchSheetUser"
import { getUserPendingAccess } from "@/mutations/admin/collections/getUserPendingAccess"
import { updateUserPendingAccess } from "@/mutations/admin/collections/updateUserPendingAccess"
import { toast } from "@/utils/toast"
import { usersTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import {
  BotIcon,
  CalendarPlusIcon,
  CircleCheckIcon,
  LeafIcon,
  WalletIcon,
} from "lucide-react"
import { useEffect, useReducer } from "react"
import StepManagement from "./sections/step-management"

interface UserSheetState {
  data: {
    user: InferSelectModel<typeof usersTable> | null
  } | null
  pendingAccess: number | null
  isPendingAccessUpdating: boolean
}

type UserSheetAction =
  | {
      type: "SET_INITIAL_DATA"
      payload: {
        user: InferSelectModel<typeof usersTable> | null
        pendingAccess: number | null
      }
    }
  | {
      type: "SET_PENDING_ACCESS_UPDATING"
      payload: { isPendingAccessUpdating: boolean }
    }
  | {
      type: "UPDATE_PENDING_ACCESS_SUCCESS"
      payload: { pendingAccess: number }
    }

const initialState: UserSheetState = {
  data: null,
  pendingAccess: null,
  isPendingAccessUpdating: false,
}

function userSheetReducer(
  state: UserSheetState,
  action: UserSheetAction
): UserSheetState {
  switch (action.type) {
    case "SET_INITIAL_DATA":
      return {
        ...state,
        data: {
          user: action.payload.user,
        },
        pendingAccess: action.payload.pendingAccess,
      }
    case "SET_PENDING_ACCESS_UPDATING":
      return {
        ...state,
        isPendingAccessUpdating: action.payload.isPendingAccessUpdating,
      }
    case "UPDATE_PENDING_ACCESS_SUCCESS":
      return {
        ...state,
        pendingAccess: action.payload.pendingAccess,
        isPendingAccessUpdating: false,
      }
    default:
      return state
  }
}

export default function UserSheet() {
  const { sheetData } = useCollection()
  const [state, dispatch] = useReducer(userSheetReducer, initialState)

  useEffect(() => {
    const fetchUser = async () => {
      if (!sheetData.data?.id) return
      const { data, error } = await fetchSheetUser(
        sheetData.data.id,
        "user-collection"
      )

      if (error) {
        toast({
          title: "No user found",
          description: "Please try again later",
          variant: "destructive",
        })
        return
      }

      // Fetch pending access separately for user-collection
      let pendingAccessData = null
      if (data?.user?.id) {
        const pendingAccessResult = await getUserPendingAccess(data.user.id)
        if (!pendingAccessResult.error) {
          pendingAccessData = pendingAccessResult.data
        }
      }

      dispatch({
        type: "SET_INITIAL_DATA",
        payload: {
          user: data?.user || null,
          pendingAccess: pendingAccessData,
        },
      })
    }
    fetchUser()
  }, [sheetData.data])

  const handleUpdatePendingAccess = async (newPendingAccess: number) => {
    if (!state.data?.user?.id) {
      toast({
        title: "Error",
        description: "User ID is not available.",
        variant: "destructive",
      })
      return
    }

    dispatch({
      type: "SET_PENDING_ACCESS_UPDATING",
      payload: { isPendingAccessUpdating: true },
    })

    try {
      const result = await updateUserPendingAccess(
        state.data.user.id,
        newPendingAccess
      )

      if (result.error) {
        console.error("Failed to update pending access:", result.error)
        toast({
          title: "Error",
          description: result.error,
          variant: "destructive",
        })
      } else {
        dispatch({
          type: "UPDATE_PENDING_ACCESS_SUCCESS",
          payload: { pendingAccess: newPendingAccess },
        })
        toast({
          title: "Success",
          description: "Pending access updated",
          variant: "success",
        })
      }
    } catch (error) {
      console.error("Error updating pending access:", error)
      toast({
        title: "Error",
        description: "Error updating pending access",
        variant: "destructive",
      })
    } finally {
      dispatch({
        type: "SET_PENDING_ACCESS_UPDATING",
        payload: { isPendingAccessUpdating: false },
      })
    }
  }

  if (!state.data) return null

  return (
    <div className="flex flex-col gap-4 p-3">
      <div className="flex items-center gap-3 rounded-md border border-gray-200 p-2">
        <div className="flex h-fit w-fit items-center justify-center rounded-md border border-gray-200 bg-white p-2">
          <p className="text-2xl font-medium">
            {state.data.user?.fullName
              ?.split(" ")
              .map((name) => name[0])
              .join("")}
          </p>
        </div>
        <div className="flex flex-col">
          <p className="text-md font-medium">{state.data.user?.fullName}</p>
          <p className="text-sm text-gray-500">{state.data.user?.email}</p>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <div className="flex w-full items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarPlusIcon className="h-4 w-4 text-gray-800" />
              <h4 className="text-sm font-medium text-gray-900">Created At</h4>
            </div>
            <p className="text-sm text-gray-500">
              {state.data.user?.createdAt.toLocaleDateString(undefined, {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex w-full items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <LeafIcon className="h-4 w-4 text-gray-800" />
              <h4 className="text-sm font-medium text-gray-900">
                Current Plan
              </h4>
            </div>
            <p className="text-sm text-gray-500">
              {state.data.user?.plan
                ? state.data.user.plan.charAt(0).toUpperCase() +
                  state.data.user.plan.slice(1)
                : "-"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex w-full items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CircleCheckIcon className="h-4 w-4 text-gray-800" />
              <h4 className="text-sm font-medium text-gray-900">
                Email Verified
              </h4>
            </div>
            <p className="text-sm text-gray-500">
              {state.data.user?.emailVerified ? "Yes" : "No"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex w-full items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <WalletIcon className="h-4 w-4 text-gray-800" />
              <h4 className="text-sm font-medium text-gray-900">Customer ID</h4>
            </div>
            <p className="text-sm text-gray-500">
              {state.data.user?.stripeCustomerId}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex w-full items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BotIcon className="h-4 w-4 text-gray-800" />
              <h4 className="text-sm font-medium text-gray-900">Agent Limit</h4>
            </div>
            <p className="text-sm text-gray-500">
              {state.data.user?.agentLimit}
            </p>
          </div>
        </div>
      </div>
      {state.pendingAccess !== null &&
        state.pendingAccess < 5 &&
        state.pendingAccess >= 0 && (
          <>
            <Separator />
            <StepManagement
              label="Pending Access Step"
              activeStep={state.pendingAccess ?? 0}
              options={[
                { label: "Business Form", value: 0 },
                { label: "Pending Access (<$250 ARR)", value: 1 },
                { label: "Pending Access (>$250 ARR)", value: 2 },
                { label: "Payment Options", value: 3 },
                { label: "Payment Successful", value: 4 },
              ]}
              onUpdate={(step) => handleUpdatePendingAccess(step)}
              isUpdating={state.isPendingAccessUpdating}
            />
          </>
        )}
    </div>
  )
}
