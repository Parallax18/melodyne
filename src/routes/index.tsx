import { BrowserRouter, Route, Routes } from "react-router-dom"

import HomePage from "@/routes/home"
import CreatePage from "@/routes/create"
import PreviewPage from "@/routes/preview"

export default function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/create" element={<CreatePage />} />
        <Route path="/preview" element={<PreviewPage />} />
      </Routes>
    </BrowserRouter>
  )
}
