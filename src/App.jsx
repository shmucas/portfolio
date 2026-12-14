import CityApp from './components/CityApp'
import { Analytics } from '@vercel/analytics/react'

export default function App() {
  return (
    <>
      <Analytics />
      <CityApp />
    </>
  )
}
