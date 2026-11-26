export default function PageHeader({ title, subtitle, actions, icon }) {
  return (
    <div className="page-header no-print">
      <div className="page-header-text">
        <h1 className="page-title">{icon && <span className="page-icon">{icon}</span>}{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  )
}
