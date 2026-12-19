import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { enableSpatialNav } from './spatial'

const tv = /Android TV|GoogleTV|AFT|MiTV|MIBOX|SmartTV|Tizen|Web0S|BRAVIA/i.test(navigator.userAgent)
  || new URLSearchParams(location.search).has('tv')
if (tv) { document.documentElement.classList.add('tv'); enableSpatialNav() }

createRoot(document.getElementById('root')!).render(<App tv={tv} />)

if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js')
