import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

// StrictMode is intentionally omitted: React 18 double-invocation in dev
// causes Supabase's auth storage lock to be stolen, breaking session handling.
ReactDOM.createRoot(document.getElementById('root')!).render(<App />)
