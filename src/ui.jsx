export function Modal({ title, onClose, children }) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h2>{title}</h2>
          <button className="x" onClick={onClose}>✕</button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Msg({ msg }) {
  if (!msg) return null
  return <div className={msg.ok ? 'success' : 'error'}>{msg.text}</div>
}
