import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { useCollection } from "@/context/admin/collection-provider"
import { fetchSheetUser } from "@/mutations/admin/collections/fetchSheetUser"
import { updateProcessSheet } from "@/mutations/admin/collections/updateProcessSheet"
import { updateUserPendingAccess } from "@/mutations/admin/collections/updateUserPendingAccess"
import { toast } from "@/utils/toast"
import { processTable, usersTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import {
  BriefcaseBusiness,
  CalendarArrowUp,
  CalendarPlusIcon,
  ExternalLinkIcon,
  LeafIcon,
} from "lucide-react"
import Link from "next/link"
import { useEffect, useReducer } from "react"
import StepManagement from "./sections/step-management"

interface ProcessSheetState {
  data: {
    process: InferSelectModel<typeof processTable> | null
    user: InferSelectModel<typeof usersTable> | null
  } | null
  step: number | null
  pendingAccess: number | null
  displayGeneration: boolean
  isUpdating: boolean
  isPendingAccessUpdating: boolean
}

type ProcessSheetAction =
  | {
      type: "SET_INITIAL_DATA"
      payload: {
        process: InferSelectModel<typeof processTable> | null
        user: InferSelectModel<typeof usersTable> | null
        step: number | null
        pendingAccess: number | null
        displayGeneration: boolean
      }
    }
  | {
      type: "SET_UPDATING"
      payload: { isUpdating: boolean }
    }
  | {
      type: "SET_PENDING_ACCESS_UPDATING"
      payload: { isPendingAccessUpdating: boolean }
    }
  | {
      type: "UPDATE_PROCESS_SUCCESS"
      payload: { step: number }
    }
  | {
      type: "UPDATE_PENDING_ACCESS_SUCCESS"
      payload: { pendingAccess: number }
    }
  | {
      type: "UPDATE_DISPLAY_GENERATION"
      payload: { displayGeneration: boolean }
    }

const initialState: ProcessSheetState = {
  data: null,
  step: null,
  pendingAccess: null,
  displayGeneration: false,
  isUpdating: false,
  isPendingAccessUpdating: false,
}

function processSheetReducer(
  state: ProcessSheetState,
  action: ProcessSheetAction
): ProcessSheetState {
  switch (action.type) {
    case "SET_INITIAL_DATA":
      return {
        ...state,
        data: {
          process: action.payload.process,
          user: action.payload.user,
        },
        step: action.payload.step,
        pendingAccess: action.payload.pendingAccess,
        displayGeneration: action.payload.displayGeneration,
      }
    case "SET_UPDATING":
      return {
        ...state,
        isUpdating: action.payload.isUpdating,
      }
    case "SET_PENDING_ACCESS_UPDATING":
      return {
        ...state,
        isPendingAccessUpdating: action.payload.isPendingAccessUpdating,
      }
    case "UPDATE_PROCESS_SUCCESS":
      return {
        ...state,
        data: state.data
          ? {
              ...state.data,
              process: state.data.process
                ? {
                    ...state.data.process,
                    step: action.payload.step,
                    updatedAt: new Date(),
                  }
                : null,
            }
          : null,
        step: action.payload.step,
        isUpdating: false,
      }
    case "UPDATE_PENDING_ACCESS_SUCCESS":
      return {
        ...state,
        pendingAccess: action.payload.pendingAccess,
        isPendingAccessUpdating: false,
      }
    case "UPDATE_DISPLAY_GENERATION":
      return {
        ...state,
        displayGeneration: action.payload.displayGeneration,
        data: state.data
          ? {
              ...state.data,
              process: state.data.process
                ? {
                    ...state.data.process,
                    displayGeneration: action.payload.displayGeneration,
                  }
                : null,
            }
          : null,
      }
    default:
      return state
  }
}

export default function ProcessSheet() {
  const { sheetData } = useCollection()
  const [state, dispatch] = useReducer(processSheetReducer, initialState)

  useEffect(() => {
    const fetchUser = async () => {
      if (!sheetData.data?.id) return

      const { data, error } = await fetchSheetUser(
        sheetData.data.id,
        "process-collection"
      )

      if (error) {
        console.error(error)
        return
      }

      console.log(data)

      dispatch({
        type: "SET_INITIAL_DATA",
        payload: {
          process: data?.process || null,
          user: data?.user || null,
          step: data?.process?.step ?? null,
          pendingAccess: data?.pendingAccess ?? null,
          displayGeneration: data?.process?.displayGeneration ?? false,
        },
      })
    }
    fetchUser()
  }, [sheetData.data])

  const handleUpdateStep = async (newStep: number) => {
    if (!state.data?.process?.id) return

    dispatch({ type: "SET_UPDATING", payload: { isUpdating: true } })

    try {
      const result = await updateProcessSheet(state.data.process.id, newStep)

      if (result.error) {
        console.error("Failed to update step:", result.error)
        toast({
          title: "Error",
          description: result.error,
          variant: "destructive",
        })
      } else {
        dispatch({
          type: "UPDATE_PROCESS_SUCCESS",
          payload: { step: newStep },
        })
        toast({
          title: "Success",
          description: "Step updated",
          variant: "success",
        })
      }
    } catch (error) {
      console.error("Error updating step:", error)
      toast({
        title: "Error",
        description: "Error updating step",
        variant: "destructive",
      })
    } finally {
      dispatch({ type: "SET_UPDATING", payload: { isUpdating: false } })
    }
  }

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

  const handleUpdateDisplayGeneration = async (checked: boolean) => {
    if (!state.data?.process?.id) return

    console.log(
      "Updating display generation:",
      checked,
      "Current state:",
      state.data.process?.displayGeneration
    )

    const result = await updateProcessSheet(
      state.data.process.id,
      undefined,
      checked
    )

    if (!result.error) {
      dispatch({
        type: "UPDATE_DISPLAY_GENERATION",
        payload: { displayGeneration: checked },
      })
    }
  }

  if (!state.data) return null

  console.log(
    "Switch checked state:",
    state.data.process?.displayGeneration ?? false
  )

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
              {state.data.process?.createdAt.toLocaleDateString(undefined, {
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
              <CalendarArrowUp className="h-4 w-4 text-gray-800" />
              <h4 className="text-sm font-medium text-gray-900">Updated At</h4>
            </div>
            <p className="text-sm text-gray-500">
              {state.data.process?.updatedAt.toLocaleDateString(undefined, {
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
              <BriefcaseBusiness className="h-4 w-4 text-gray-800" />
              <h4 className="text-sm font-medium text-gray-900">
                Business Goals
              </h4>
            </div>
            <Link
              href={`/dashboard/admin/collections/process/${state.data.process?.id}`}
              className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-900 hover:underline"
            >
              View Goals
              <ExternalLinkIcon className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
      <Separator />
      <StepManagement
        label="Pending Access Step"
        activeStep={state.pendingAccess ?? 0}
        options={[
          { label: "Onboarding Process", value: 0 },
          { label: "Payment Successful", value: 1 },
          { label: "Curation Process", value: 2 },
          { label: "Dashboard", value: 3 },
        ]}
        onUpdate={(step) => handleUpdatePendingAccess(step)}
        isUpdating={state.isPendingAccessUpdating}
      />
      {state.pendingAccess === 2 && (
        <StepManagement
          label="Onboarding Step"
          activeStep={state.step ?? 1}
          options={[
            { label: "Digital Twin Interview", value: 1 },
            { label: "Curation 1 / Onboarding", value: 2 },
            { label: "Curation 2 / Onboarding", value: 3 },
          ]}
          onUpdate={(step) => handleUpdateStep(step)}
          isUpdating={state.isUpdating}
        />
      )}
      {state.pendingAccess === 2 && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <h4 className="text-sm font-medium text-gray-900">
              Display Generation
            </h4>
          </div>
          <div className="flex items-center gap-2">
            <Switch
              checked={state.data.process?.displayGeneration ?? false}
              onCheckedChange={(checked) =>
                handleUpdateDisplayGeneration(checked)
              }
              className="[&[data-state=checked]]:bg-[var(--primary)] [&[data-state=unchecked]]:bg-[var(--input)]"
            />
            <label className="text-sm text-gray-600">
              {state.data.process?.displayGeneration ? "Enabled" : "Disabled"}
            </label>
          </div>
        </div>
      )}
    </div>
  )
}
