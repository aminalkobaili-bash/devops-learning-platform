import { Routes, Route } from 'react-router'
import Layout from './components/Layout.jsx'
import HomePage from './pages/HomePage.jsx'
import ProjectPage from './pages/ProjectPage.jsx'
import ModulePage from './pages/ModulePage.jsx'
import NotFound from './pages/NotFound.jsx'

const studySections = [
  { path: 'roadmap', projectId: 'junior-roadmap' },
  { path: 'general-interview', projectId: 'general-interview' },
  { path: 'interview', projectId: 'devops-interview' },
]

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        {studySections.map(({ path, projectId }) => (
          <Route key={path} path={path}>
            <Route index element={<ProjectPage sectionId={projectId} basePath={`/${path}`} />} />
            <Route path=":moduleId" element={<ModulePage sectionId={projectId} basePath={`/${path}`} />} />
          </Route>
        ))}
        <Route path="p/:projectId" element={<ProjectPage />} />
        <Route path="p/:projectId/:moduleId" element={<ModulePage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
