import type { Proveedor, ProductoProveedorIntermedia } from '../../types/products';
import './SupplierPriceTable.css';

interface SupplierPriceTableProps {
  proveedorPrincipal?: Proveedor;
  proveedoresAdicionales: ProductoProveedorIntermedia[];
}

export const SupplierPriceTable: React.FC<SupplierPriceTableProps> = ({
  proveedorPrincipal,
  proveedoresAdicionales
}) => {
  // Buscar datos del proveedor principal en proveedores_adicionales
  const proveedorPrincipalData = proveedoresAdicionales.find(
    p => p.id_proveedor === proveedorPrincipal?.id_proveedor
  );
  
  // Filtrar proveedores adicionales (excluir el principal)
  const soloAdicionales = proveedoresAdicionales.filter(
    p => p.id_proveedor !== proveedorPrincipal?.id_proveedor
  );
  
  // Calcular el mejor precio (más bajo) de TODOS los proveedores
  const todosLosProveedores = proveedoresAdicionales;
  const preciosConDatos = todosLosProveedores.filter(p => p.costo_unitario !== null && p.costo_unitario !== undefined);
  const mejorPrecio = preciosConDatos.length > 0 
    ? Math.min(...preciosConDatos.map(p => p.costo_unitario!))
    : null;

  return (
    <div className="supplier-price-table-container">
      <h3 className="supplier-price-table-title">📦 Proveedores Disponibles</h3>
      
      <div className="supplier-price-table-wrapper">
        <table className="supplier-price-table">
          <thead>
            <tr>
              <th>Proveedor</th>
              <th>Costo Unitario</th>
              <th>Tiempo Entrega</th>
              <th>Código Proveedor</th>
            </tr>
          </thead>
          <tbody>
            {/* Proveedor Principal */}
            {proveedorPrincipal && (
              <tr className="supplier-principal-row">
                <td>
                  <span className="supplier-name">
                    ⭐ {proveedorPrincipal.nombre}
                  </span>
                  <span className="supplier-badge principal">Principal</span>
                </td>
                <td className="supplier-price">
                  {proveedorPrincipalData?.costo_unitario !== null && proveedorPrincipalData?.costo_unitario !== undefined ? (
                    <span className={`price-value ${proveedorPrincipalData.costo_unitario === mejorPrecio ? 'best-price' : ''}`}>
                      ${proveedorPrincipalData.costo_unitario.toFixed(2)}
                      {proveedorPrincipalData.costo_unitario === mejorPrecio && <span className="best-price-badge">Mejor precio</span>}
                    </span>
                  ) : (
                    <span className="price-empty">-</span>
                  )}
                </td>
                <td className="supplier-delivery">
                  {proveedorPrincipalData?.tiempo_entrega_dias !== null && proveedorPrincipalData?.tiempo_entrega_dias !== undefined ? (
                    <span className="delivery-value">
                      {proveedorPrincipalData.tiempo_entrega_dias} {proveedorPrincipalData.tiempo_entrega_dias === 1 ? 'día' : 'días'}
                    </span>
                  ) : (
                    <span className="delivery-empty">-</span>
                  )}
                </td>
                <td className="supplier-code">
                  {proveedorPrincipalData?.codigo_proveedor ? (
                    <span className="code-value">{proveedorPrincipalData.codigo_proveedor}</span>
                  ) : (
                    <span className="code-empty">-</span>
                  )}
                </td>
              </tr>
            )}

            {/* Proveedores Adicionales */}
            {soloAdicionales.length === 0 ? (
              <tr>
                <td colSpan={4} className="no-suppliers">
                  No hay proveedores adicionales configurados
                </td>
              </tr>
            ) : (
              soloAdicionales.map((proveedorIntermedia) => {
                const esMejorPrecio = mejorPrecio !== null && 
                  proveedorIntermedia.costo_unitario === mejorPrecio;
                
                return (
                  <tr 
                    key={proveedorIntermedia.id_producto_proveedor}
                    className={`supplier-row ${!proveedorIntermedia.activo ? 'inactive' : ''}`}
                  >
                    <td>
                      <span className="supplier-name">
                        {proveedorIntermedia.proveedor?.nombre || 'Proveedor Desconocido'}
                      </span>
                      {!proveedorIntermedia.activo && (
                        <span className="supplier-badge inactive">Inactivo</span>
                      )}
                    </td>
                    <td className="supplier-price">
                      {proveedorIntermedia.costo_unitario !== null && proveedorIntermedia.costo_unitario !== undefined ? (
                        <span className={`price-value ${esMejorPrecio ? 'best-price' : ''}`}>
                          ${proveedorIntermedia.costo_unitario.toFixed(2)}
                          {esMejorPrecio && <span className="best-price-badge">Mejor precio</span>}
                        </span>
                      ) : (
                        <span className="price-empty">-</span>
                      )}
                    </td>
                    <td className="supplier-delivery">
                      {proveedorIntermedia.tiempo_entrega_dias !== null && proveedorIntermedia.tiempo_entrega_dias !== undefined ? (
                        <span className="delivery-value">
                          {proveedorIntermedia.tiempo_entrega_dias} {proveedorIntermedia.tiempo_entrega_dias === 1 ? 'día' : 'días'}
                        </span>
                      ) : (
                        <span className="delivery-empty">-</span>
                      )}
                    </td>
                    <td className="supplier-code">
                      {proveedorIntermedia.codigo_proveedor ? (
                        <span className="code-value">{proveedorIntermedia.codigo_proveedor}</span>
                      ) : (
                        <span className="code-empty">-</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Resumen de mejor precio */}
      {mejorPrecio !== null && (
        <div className="supplier-best-price-summary">
          💡 <strong>Mejor precio disponible:</strong> ${mejorPrecio.toFixed(2)}
        </div>
      )}
    </div>
  );
};

