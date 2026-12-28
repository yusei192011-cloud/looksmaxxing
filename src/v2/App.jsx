import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from '../data/queryClient'
import { LangProvider } from '../i18n/LangContext'
import { ToastProvider } from '../components/Toast'
import ErrorBoundary from '../app/ErrorBoundary'
import RootRouter from './RootRouter'
import './theme.css'

// One retry instead of three: a failed request should show the saved data and
// move on, not keep the screen waiting.
queryClient.setDefaultOptions({ queries: { retry: 1 } })

export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <LangProvider>
          <ToastProvider>
            <RootRouter />
          </ToastProvider>
        </LangProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  )
}
