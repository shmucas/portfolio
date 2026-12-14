import { renderToString } from 'react-dom/server'
import ReadPage from './ReadPage'

export const render = () => renderToString(<ReadPage />)
