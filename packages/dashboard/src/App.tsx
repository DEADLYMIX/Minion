import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Layout } from './components/Layout.js';
import { Dashboard } from './pages/Dashboard.js';
import { TaskList } from './pages/TaskList.js';
import { RunViewer } from './pages/RunViewer.js';
import { Projects } from './pages/Projects.js';
import { Dispatch } from './pages/Dispatch.js';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5_000,
      retry: 1,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/tasks" element={<TaskList />} />
            <Route path="/runs/:runId" element={<RunViewer />} />
            <Route path="/projects" element={<Projects />} />
            <Route path="/dispatch" element={<Dispatch />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
