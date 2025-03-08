import {
  Dialog,
  DialogTitle,
  DialogHeader,
  DialogContent,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"

type ModalContent = {
  title: string
  header: string
  description: string
  buttonText: string
  onButtonClick: () => void
}

type FormDialogProps = {
  showModal: boolean
  setShowModal: (showModal: boolean) => void
  modalContent: ModalContent
}

export default function FormDialog({
  showModal,
  setShowModal,
  modalContent,
}: FormDialogProps) {
  return (
    <Dialog open={showModal} onOpenChange={setShowModal}>
      <DialogContent>
        <DialogHeader className="hidden">
          <DialogTitle>{modalContent.title}</DialogTitle>
          <DialogDescription>{modalContent.description}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2 mb-4 -mt-2">
          <p className="text-base font-medium text-gray-900">
            {modalContent.header}
          </p>
          <p className="text-sm text-gray-500">{modalContent.description}</p>
        </div>
        <DialogFooter>
          <div className="flex justify-between w-full">
            <Button
              variant="outline"
              onClick={() => setShowModal(false)}
              type="button"
              size="sm"
            >
              Cancel
            </Button>
            <Button
              onClick={modalContent.onButtonClick}
              type="button"
              size="sm"
            >
              {modalContent.buttonText}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
