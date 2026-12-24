import { useLocation, useNavigate } from 'react-router'

export function useBackToClose() {
  const { state } = useLocation() as { state: { isPanelOpen?: boolean } | null }
  const navigate = useNavigate()
  const isOpen = state?.isPanelOpen === true

  function open() {
    if (!isOpen) void navigate('.', { state: { ...state, isPanelOpen: true } })
  }

  function close() {
    if (isOpen) void navigate(-1)
  }

  return [isOpen, open, close] as const
}
