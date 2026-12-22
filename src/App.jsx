import { NavLink, Route, Routes } from 'react-router-dom'
import Dashboard from './pages/Dashboard.jsx'
import Assignments from './pages/Assignments.jsx'
import MapPage from './pages/Map.jsx'
import Maintenance from './pages/Maintenance.jsx'
import Parking from './pages/Parking.jsx'

export default function App() {
  return (
    <>
      <nav>
        <strong>버스 차고지 ERP</strong>
        <NavLink to="/" end>대시보드</NavLink>
        <NavLink to="/assignments">배차</NavLink>
        <NavLink to="/map">지도</NavLink>
        <NavLink to="/maintenance">정비·재고</NavLink>
        <NavLink to="/parking">주차장</NavLink>
      </nav>
      <main>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/assignments" element={<Assignments />} />
          <Route path="/map" element={<MapPage />} />
          <Route path="/maintenance" element={<Maintenance />} />
          <Route path="/parking" element={<Parking />} />
        </Routes>
      </main>
    </>
  )
}
