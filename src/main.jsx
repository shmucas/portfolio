import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import Photos from './Photos.jsx'
import './index.css'

// No router: the photo gallery is the only other page.
const isPhotos = window.location.pathname.replace(/\/$/, '') === '/photos'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {isPhotos ? <Photos /> : <App />}
  </React.StrictMode>,
)
