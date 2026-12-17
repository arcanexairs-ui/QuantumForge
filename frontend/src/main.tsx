import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './styles.css'

// In production, route every existing /api request to the separately hosted FastAPI service.
// Locally, leave requests untouched so Vite's /api proxy continues to work.
const apiBaseUrl = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env?.VITE_API_URL?.replace(/\/+$/, '')
if (apiBaseUrl) {
  const nativeFetch = window.fetch.bind(window)
  window.fetch = (input, init) => {
    if (typeof input === 'string' && input.startsWith('/api/')) {
      return nativeFetch(`${apiBaseUrl}${input}`, init)
    }
    return nativeFetch(input, init)
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
