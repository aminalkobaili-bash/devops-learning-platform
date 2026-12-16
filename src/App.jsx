import { Navigate, Routes, Route, useParams } from 'react-router'
import Layout from './components/Layout.jsx'
import HomePage from './pages/HomePage.jsx'
import ProjectPage from './pages/ProjectPage.jsx'
import ModulePage from './pages/ModulePage.jsx'
import NotFound from './pages/NotFound.jsx'
import StudyPage, { StudyIndex } from './pages/StudyPage.jsx'
import StudyPlanPage from './pages/StudyPlanPage.jsx'
import ContextIncident from './pages/ContextIncident.jsx'
import Training from './pages/Training.jsx'

const studySections = [
  { path: 'hr-screening', projectId: 'general-interview' },
  { path: 'interview', projectId: 'devops-interview' },
]

function LegacyInterviewRedirect() {
  const { moduleId } = useParams()
  const lesson = moduleId === 'intro' ? 'first-call' : moduleId === 'behavior' ? 'strengths' : ''
  return <Navigate to={lesson ? `/hr-screening/${lesson}` : '/hr-screening'} replace />
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="training/cases/kubernetes-context" element={<ContextIncident />} />
        <Route path="training/:mode?" element={<Training />} />
        <Route path="roadmap" element={<StudyIndex />} />
        <Route path="study-plan" element={<StudyPlanPage />} />
        <Route path="roadmap/:moduleId" element={<ModulePage sectionId="junior-roadmap" basePath="/roadmap" />} />
        <Route path="learn/:courseId/:moduleId?" element={<StudyPage />} />
        <Route path="general-interview/:moduleId?" element={<LegacyInterviewRedirect />} />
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
