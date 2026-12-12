import { Link } from 'react-router-dom'

import { usePerson } from '../../auth/AuthContext'
import { usePageTitle } from '../../shared/usePageTitle'
import { navFor, type NavGroup } from '../../shell/nav'

/** The page of a Leader, Admin or Owner tab: that tab's screens, as buttons. */
export default function LeadHome({ id }: { id: NavGroup['id'] }) {
  const person = usePerson()
  const group = navFor(person).find((g) => g.id === id)
  usePageTitle(group?.label ?? '')
  if (!group) return null
  return (
    <div className="container">
      <div className="card">
        <h1>{group.label}</h1>
        <ul className="tiles plain-list">
          {group.links.map((item) => (
            <li key={item.to}>
              <Link className="card shortcut" to={item.to}>
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
