import { Navigate, Route, Routes } from 'react-router';
import Marco from './componentes/Marco';
import Caja from './paginas/Caja';
import Cajas from './paginas/Cajas';
import Clientes from './paginas/Clientes';
import Ingreso from './paginas/Ingreso';
import Productos from './paginas/Productos';
import RegistroRapido from './paginas/RegistroRapido';
import Reportes from './paginas/Reportes';
import Usuarios from './paginas/Usuarios';
import Vender from './paginas/Vender';
import Ventas from './paginas/Ventas';

export default function App() {
  return (
    <Routes>
      <Route path="/ingresar" element={<Ingreso />} />
      {/* Todo lo que está dentro de <Marco> exige haber ingresado */}
      <Route element={<Marco />}>
        <Route path="/" element={<Vender />} />
        <Route path="/ventas" element={<Ventas />} />
        <Route path="/clientes" element={<Clientes />} />
        <Route path="/caja" element={<Caja />} />
        <Route path="/productos" element={<Productos />} />
        <Route path="/productos/registro" element={<RegistroRapido />} />
        <Route path="/reportes" element={<Reportes />} />
        <Route path="/cajas" element={<Cajas />} />
        <Route path="/usuarios" element={<Usuarios />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
