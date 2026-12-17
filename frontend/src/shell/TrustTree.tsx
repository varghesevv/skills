import { t, type StringKey } from '../i18n'
import { useDesktop } from './useWide'

type Role = 'owner' | 'admin' | 'verifier' | 'provider' | 'searcher'

/** One role in the tree: its name in the role's colour, and optionally one line on what it does. */
function Node({ role, name, note }: { role: Role; name: StringKey; note?: StringKey }) {
  return (
    <div className={`trust-tree-node trust-tree-${role}`}>
      <strong>{t(name)}</strong>
      {note && <span className="trust-tree-note">{t(note)}</span>}
    </div>
  )
}

/** The members of one home group: its searchers and providers. */
function Members({ notes }: { notes: boolean }) {
  return (
    <div className="trust-tree-members">
      <Node
        role="searcher"
        name="trustTree.searchers"
        note={notes ? 'trustTree.searchers.note' : undefined}
      />
      <Node
        role="provider"
        name="trustTree.providers"
        note={notes ? 'trustTree.providers.note' : undefined}
      />
    </div>
  )
}

/** A home group: its leader, with its members below. */
function HomeGroup({ notes, tag }: { notes: boolean; tag: StringKey }) {
  return (
    <div className="trust-tree-group">
      <div className="trust-tree-tag">{t(tag)}</div>
      <Node
        role="verifier"
        name={tag === 'trustTree.homegroup' ? 'trustTree.verifier' : 'trustTree.verifiers'}
        note={notes ? 'trustTree.verifier.note' : undefined}
      />
      <div className="trust-tree-stem trust-tree-stem-short" />
      <Members notes={notes} />
    </div>
  )
}

/** The wide tree: the OWNER over two churches, the first opened up to two home groups. */
function WideTree() {
  return (
    <div className="trust-tree-wide">
      <Node role="owner" name="trustTree.owner" note="trustTree.owner.note" />
      <div className="trust-tree-stem" />
      <div className="trust-tree-row">
        <div className="trust-tree-branch">
          <div className="trust-tree-church">
            <div className="trust-tree-tag">{t('trustTree.church')}</div>
            <Node role="admin" name="trustTree.admin" note="trustTree.admin.note" />
            <div className="trust-tree-stem" />
            <div className="trust-tree-row">
              <div className="trust-tree-branch">
                <HomeGroup notes tag="trustTree.homegroup" />
              </div>
              <div className="trust-tree-branch">
                <HomeGroup notes={false} tag="trustTree.homegroup" />
              </div>
            </div>
          </div>
        </div>
        <div className="trust-tree-branch">
          <div className="trust-tree-church">
            <div className="trust-tree-tag">{t('trustTree.church')}</div>
            <Node role="admin" name="trustTree.admin" />
            <div className="trust-tree-stem" />
            <HomeGroup notes={false} tag="trustTree.homegroups" />
          </div>
        </div>
      </div>
      <p className="trust-tree-legend">
        <span>{t('trustTree.legend.lines')}</span>
        <span>{t('trustTree.legend.search')}</span>
      </p>
    </div>
  )
}

/** The narrow tree: the same chain as an indented list. */
function NarrowTree() {
  return (
    <div className="trust-tree-narrow">
      <ul>
        <li>
          <Node role="owner" name="trustTree.owner" note="trustTree.owner.note" />
          <ul>
            <li>
              <div className="trust-tree-tag">{t('trustTree.eachChurch')}</div>
              <Node role="admin" name="trustTree.admin" note="trustTree.admin.note" />
              <ul>
                <li>
                  <div className="trust-tree-tag">{t('trustTree.eachHomegroup')}</div>
                  <Node role="verifier" name="trustTree.verifier" note="trustTree.verifier.note" />
                  <ul>
                    <li>
                      <Node
                        role="searcher"
                        name="trustTree.searchers"
                        note="trustTree.searchers.note"
                      />
                    </li>
                    <li>
                      <Node
                        role="provider"
                        name="trustTree.providers"
                        note="trustTree.providers.note"
                      />
                    </li>
                  </ul>
                </li>
              </ul>
            </li>
          </ul>
        </li>
      </ul>
      <p className="trust-tree-legend">{t('trustTree.legend.search')}</p>
    </div>
  )
}

/** The trust tree on the Trust model panel: who appoints or admits whom, from the OWNER down.
 *  A tree on a desktop, an indented list on smaller screens. */
export default function TrustTree() {
  const desktop = useDesktop()
  return (
    <>
      <h3 id="trust-tree-title">{t('trustTree.title')}</h3>
      <section className="card trust-tree" aria-labelledby="trust-tree-title">
        {desktop ? <WideTree /> : <NarrowTree />}
      </section>
    </>
  )
}
