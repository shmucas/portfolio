import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import Photos from './Photos.jsx'
import ReadPage from './ReadPage.jsx'
import './index.css'

// No router: two other pages, the photo gallery and the plain read-through.
const path = window.location.pathname.replace(/\/$/, '')
const Page = path === '/photos' ? Photos : path === '/read' ? ReadPage : App

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Page />
  </React.StrictMode>,
)
