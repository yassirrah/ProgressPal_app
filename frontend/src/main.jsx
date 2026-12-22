import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/plus-jakarta-sans'
import '@fontsource-variable/inter'
import './styles/tokens.css'
import './styles/home.css'
import './index.css'
import './styles/auth.css'
import './styles/feed.css'
import './styles/my-sessions.css'
import './styles/friends.css'
import './styles/challenges.css'
import './styles/activity-types.css'
import './styles/account.css'
import './styles/profile.css'
import './styles/theme.css'
import './styles/motion.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
