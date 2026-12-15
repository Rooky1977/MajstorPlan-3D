import { MODULE_REGISTRY } from '../../modules/registry'
import { useProjectStore } from '../../store/projectStore'

export function ModuleNav() {
  const moduleId = useProjectStore((s) => s.project.moduleId)
  const setModule = useProjectStore((s) => s.setModule)

  return (
    <nav className="module-nav min-w-0" aria-label="Moduli">
      {MODULE_REGISTRY.map((m) => (
        <button
          key={m.id}
          type="button"
          className={moduleId === m.id ? 'module-card active min-w-0' : 'module-card min-w-0'}
          onClick={() => setModule(m.id)}
        >
          <span className="module-card-title">{m.title}</span>
          <span className="module-card-desc">{m.description}</span>
        </button>
      ))}
    </nav>
  )
}
