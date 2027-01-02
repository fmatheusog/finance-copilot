/** Starts the app in the browser. */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createAnswerSource } from './answer-source/create-source.ts'
import { App } from './app.tsx'
import './styles/index.css'

const root = document.getElementById('root')
if (!root) throw new Error('The page has no #root element')

createRoot(root).render(
  <StrictMode>
    <App source={createAnswerSource()} />
  </StrictMode>,
)
