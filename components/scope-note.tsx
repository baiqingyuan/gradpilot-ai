import type {ReactNode} from 'react';

export default function ScopeNote({children}:{children:ReactNode}){
 return <details className="more scope-note">
  <summary>口径说明</summary>
  <div className="scope-body">{children}</div>
 </details>;
}
