import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { NotificationCenter } from './components/NotificationCenter';
import { NotificationProvider } from './context/NotificationContext';
import { ReportProvider } from './context/ReportContext';
import { ThemeProvider } from './context/ThemeContext';
import { WelcomeHome } from './pages/WelcomeHome';
import { ReportingWorkspace } from './pages/ReportingWorkspace';
import { RapidEvidenceReporting } from './pages/RapidEvidenceReporting';
import { AdaptiveConversation } from './pages/AdaptiveConversation';
import { ReportPreview } from './pages/ReportPreview';
import { SubmissionSuccess } from './pages/SubmissionSuccess';
import { ReportTracking } from './pages/ReportTracking';
import { MyReports } from './pages/MyReports';
import { CoordinatorWorkspace } from './pages/CoordinatorWorkspace';

export function App() {
  return (
    <ThemeProvider>
      <NotificationProvider>
        <ReportProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<WelcomeHome />} />
              <Route path="/report" element={<ReportingWorkspace />} />
              <Route path="/report/rapid" element={<RapidEvidenceReporting />} />
              <Route path="/report/conversation" element={<AdaptiveConversation />} />
              <Route path="/report/preview" element={<ReportPreview />} />
              <Route path="/report/success/:code?" element={<SubmissionSuccess />} />
              <Route path="/track/:code?" element={<ReportTracking />} />
              <Route path="/my-reports" element={<MyReports />} />
              <Route path="/coordinator" element={<CoordinatorWorkspace />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            <NotificationCenter />
          </BrowserRouter>
        </ReportProvider>
      </NotificationProvider>
    </ThemeProvider>
  );
}

export default App;
