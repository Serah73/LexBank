import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import DashboardPage from './DashboardPage'
import Layout from './Layout'
import LogInPage from './LogInPage'
import RulesPage from './RulesPage'
import SignUpPage from './SignUpPage'
import SummaryPage from './SummaryPage'
import TransactionsPage from './TransactionsPage'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LogInPage />} />
        <Route path="/signup" element={<SignUpPage />} />
        <Route element={<Layout />}>
          <Route path="/transactions" element={<TransactionsPage />} />
          <Route path="/summary" element={<SummaryPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/rules" element={<RulesPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
