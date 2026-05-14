import { useState, useRef, useEffect } from 'react';
import './App.css';
import { login as apiLogin, logout as apiLogout, listDocuments, uploadDocument, listComments, addComment as apiAddComment } from './api';

const MOCK_USERS = [
  { id: 1, name: 'Mahfoudia Nour el houda', email: 'nour@dms.com', role: 'admin', department: 'Engineering', status: 'active', avatar: 'MN', joined: '2024-01-10' },
  { id: 2, name: 'Mahfoudia Imene', email: 'imene@dms.com', role: 'user', department: 'Design', status: 'active', avatar: 'MI', joined: '2024-02-14' },
  { id: 3, name: 'Kheffache Semhane', email: 'semhane@dms.com', role: 'admin', department: 'Management', status: 'active', avatar: 'KS', joined: '2023-11-05' },
  { id: 4, name: 'Souak Maroua', email: 'maroua@dms.com', role: 'user', department: 'Marketing', status: 'suspended', avatar: 'SM', joined: '2024-03-01' },
  { id: 5, name: 'Hattabi Hadil', email: 'hadil@dms.com', role: 'admin', department: 'Engineering', status: 'active', avatar: 'HH', joined: '2024-04-20' },
  { id: 6, name: 'Rania', email: 'rania@dms.com', role: 'user', department: 'HR', status: 'active', avatar: 'R', joined: '2024-05-11' },
  { id: 7, name: 'Hamid', email: 'hamid@dms.com', role: 'admin', department: 'Finance', status: 'active', avatar: 'H', joined: '2024-06-02' },
  { id: 8, name: 'Anthony', email: 'tony@dms.com', role: 'user', department: 'Marketing', status: 'suspended', avatar: 'A', joined: '2023-12-15' },
];

const MOCK_DOCS_INIT = [
  { id: 1, title: 'Financial Report', category: 'Finance', department: 'Finance', owner: 'Hamid', size: '2.4 MB', created: '2024-01-15', updated: '2024-03-10', tags: ['report', 'quarterly'], version: 3, status: 'published' },
  { id: 2, title: '2026 Marketing Roadmap', category: 'Marketing', department: 'Marketing', owner: 'Souak Maroua', size: '1.1 MB', created: '2024-02-01', updated: '2024-04-05', tags: ['roadmap', 'planning'], version: 5, status: 'published' },
  { id: 3, title: 'Engineering Guide', category: 'Technical', department: 'Engineering', owner: 'Mahfoudia Nour el houda', size: '3.2 MB', created: '2024-01-20', updated: '2024-02-28', tags: ['onboarding', 'guide'], version: 2, status: 'draft' },
  { id: 4, title: 'Brand Identity Toolkit', category: 'Design', department: 'Design', owner: 'Mahfoudia Imene', size: '15.8 MB', created: '2024-03-10', updated: '2024-04-10', tags: ['brand', 'design'], version: 1, status: 'published' },
  { id: 5, title: 'HR Policy Manual', category: 'HR', department: 'HR', owner: 'Rania', size: '4.7 MB', created: '2023-12-01', updated: '2024-01-15', tags: ['policy', 'manual'], version: 7, status: 'published' },
  { id: 6, title: 'API Integration Spec', category: 'Technical', department: 'Engineering', owner: 'Hattabi Hadil', size: '1.8 MB', created: '2024-05-01', updated: '2024-05-20', tags: ['api', 'technical'], version: 2, status: 'draft' },
  { id: 7, title: 'Annual Budget Forecast', category: 'Finance', department: 'Finance', owner: 'Hamid', size: '3.5 MB', created: '2024-01-05', updated: '2024-03-30', tags: ['budget', 'forecast'], version: 6, status: 'published' },
];

const INIT_COMMENTS = {
  1: [
    { id: 1, user: 'Mahfoudia Nour el houda', avatar: 'MN', text: 'Reviewed report, looks good overall. Further details to be discussed next meeting.', time: '2024-03-10 09:15', resolved: false },
    { id: 2, user: 'Mahfoudia Imene', avatar: 'MI', text: 'Can we add comparison charts?', time: '2024-03-11 14:30', resolved: true },
    { id: 3, user: 'Souak Maroua', avatar: 'SM', text: 'Approved for publication.', time: '2024-03-12 10:00', resolved: false },
  ],
  2: [{ id: 4, user: 'Hattabi Hadil', avatar: 'HH', text: 'Timeline for Q3 milestone seems too optimistic.', time: '2024-04-06 11:00', resolved: false }],
};

const INIT_VERSIONS = {
  1: [
    { version: 1, date: '2024-01-15', author: 'Hamid', note: 'Initial draft', size: '1.2 MB' },
    { version: 2, date: '2024-02-01', author: 'Hamid', note: 'Added executive summary', size: '1.9 MB' },
    { version: 3, date: '2024-03-10', author: 'Souak Maroua', note: 'Final edits + approval', size: '2.4 MB' },
  ],
};

const MOCK_DEPARTMENTS = [
  { id: 1, name: 'Engineering', head: 'Mahfoudia Nour el houda', members: 2, docs: 2, color: '#8b5cf6' },
  { id: 2, name: 'Design', head: 'Mahfoudia Imene', members: 1, docs: 1, color: '#a78bfa' },
  { id: 3, name: 'Management', head: 'Kheffache Semhane', members: 1, docs: 1, color: '#7c3aed' },
  { id: 4, name: 'Marketing', head: 'Souak Maroua', members: 2, docs: 1, color: '#c4b5fd' },
  { id: 5, name: 'HR', head: 'Rania', members: 1, docs: 2, color: '#ddd6fe' },
  { id: 6, name: 'Finance', head: 'Hamid', members: 1, docs: 2, color: '#6d28d9' },
];

const CATEGORIES = ['Finance', 'Strategy', 'HR', 'Design', 'Marketing', 'Technical'];

// ── Micro-components ───────────────────────────────
const Av = ({ initials, size = 36 }) => {
  const colors = ['#7c3aed','#8b5cf6','#6d28d9','#a78bfa','#5b21b6'];
  const bg = colors[initials.charCodeAt(0) % colors.length];
  return <div style={{width:size,height:size,borderRadius:'50%',background:bg,display:'flex',alignItems:'center',justifyContent:'center',color:'#fff',fontWeight:700,fontSize:size*0.35,flexShrink:0}}>{initials}</div>;
};

const Bdg = ({ children, c = 'purple' }) => {
  const map = {purple:{bg:'#ede9fe',col:'#5b21b6'},green:{bg:'#d1fae5',col:'#065f46'},yellow:{bg:'#fef3c7',col:'#92400e'},red:{bg:'#fee2e2',col:'#991b1b'},gray:{bg:'#f3f4f6',col:'#374151'},blue:{bg:'#dbeafe',col:'#1e40af'}};
  const s = map[c]||map.purple;
  return <span style={{background:s.bg,color:s.col,fontSize:'0.68rem',fontWeight:700,padding:'0.18rem 0.55rem',borderRadius:20,letterSpacing:'0.06em',textTransform:'uppercase'}}>{children}</span>;
};

const Modal = ({ open, onClose, title, children, width=520 }) => {
  if(!open) return null;
  return (
    <div className="modal-overlay" onClick={e => e.target===e.currentTarget&&onClose()}>
      <div className="modal-box" style={{maxWidth:width}}>
        <div className="modal-header"><h3>{title}</h3><button className="modal-close" onClick={onClose}>✕</button></div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
};

const Tst = ({ msg, onClose }) => (
  <div className="toast"><span>✓</span><p>{msg}</p><button onClick={onClose}>✕</button></div>
);

// ── LOGIN ─────────────────────────────────────────
const CREDS = {
  'nour@dms.com': {pw:'admin123',role:'admin',name:'Mahfoudia Nour el houda',avatar:'MN'},
  'semhane@dms.com': {pw:'admin123',role:'admin',name:'Kheffache Semhane',avatar:'KS'},
  'imene@dms.com': {pw:'user123',role:'user',name:'Mahfoudia Imene',avatar:'MI'},
  'maroua@dms.com':   {pw:'user123',role:'user',name:'Souak Maroua',avatar:'SM'},
};

function LoginPage({onLogin}) {
  const [email,setEmail]=useState('');
  const [pw,setPw]=useState('');
  const [err,setErr]=useState('');
  const [loading,setLoading]=useState(false);

  const submit = async e => {
      e.preventDefault(); setLoading(true);
      try {
        const u = await apiLogin(email, pw);
        onLogin(u);
      } catch {
        // Backend offline — try local credentials so demo still works
        const local = CREDS[email.toLowerCase()];
        if (local && local.pw === pw) {
          onLogin({ email, role: local.role, name: local.name, avatar: local.avatar });
        } else {
          setErr('Invalid credentials. Use demo accounts below.');
          setLoading(false);
        }
      }
    };

  return (
    <div className="login-page">
      <div className="login-orb o1"/><div className="login-orb o2"/><div className="login-orb o3"/>
      <div className="login-card">
        <div className="login-brand">
          <div className="login-logo">
            <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
              <rect x="3" y="2" width="14" height="20" rx="2.5" fill="white" fillOpacity="0.3" stroke="white" strokeWidth="1.5"/>
              <rect x="9" y="6" width="14" height="20" rx="2.5" fill="white" fillOpacity="0.15" stroke="white" strokeWidth="1.5"/>
              <line x1="7" y1="9" x2="15" y2="9" stroke="white" strokeWidth="1.4" strokeLinecap="round"/>
              <line x1="7" y1="13" x2="15" y2="13" stroke="white" strokeWidth="1.4" strokeLinecap="round"/>
              <line x1="7" y1="17" x2="11" y2="17" stroke="white" strokeWidth="1.4" strokeLinecap="round"/>
            </svg>
          </div>
          <div><h1 className="login-title">DMS Portal</h1><p className="login-sub">Document Management System</p></div>
        </div>
        <form onSubmit={submit} className="login-form">
          <div className="form-group"><label>Email address</label><input type="email" value={email} onChange={e=>{setEmail(e.target.value);setErr('');}} placeholder="you@dms.com" required/></div>
          <div className="form-group"><label>Password</label><input type="password" value={pw} onChange={e=>{setPw(e.target.value);setErr('');}} placeholder="••••••••" required/></div>
          {err&&<div className="login-error">{err}</div>}
          <button type="submit" className="login-btn" disabled={loading}>{loading?<span className="spinner"/>:'Sign in'}</button>
        </form>
        <div className="login-hints">
          <p>Quick access:</p>
          <div className="hint-chips">
            <span onClick={()=>{setEmail('nour@dms.com');setPw('admin123');}}>👑 Admin</span>
            <span onClick={()=>{setEmail('maroua@dms.com');setPw('user123');}}>👤 User</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── SIDEBAR ───────────────────────────────────────
function Sidebar({user,view,setView,onLogout}) {
  const links = [
    {id:'dashboard',icon:'◈',label:'Dashboard'},
    {id:'documents',icon:'📄',label:'Documents'},
    ...(user.role==='admin'?[
      {id:'users',icon:'👥',label:'Users'},
      {id:'departments',icon:'🏢',label:'Departments'},
      {id:'categories',icon:'🏷️',label:'Categories'},
    ]:[]),
  ];
  return (
    <aside className="sidebar">
      <div className="sidebar-brand"><div className="brand-gem"/><span>DMS</span></div>
      <nav className="sidebar-nav">
        {links.map(l=>(
          <button key={l.id} className={`nav-item${view===l.id?' active':''}`} onClick={()=>setView(l.id)}>
            <span className="nav-icon">{l.icon}</span><span>{l.label}</span>
          </button>
        ))}
      </nav>
      {user.role==='admin'&&<div className="admin-chip">Admin</div>}
      <div className="sidebar-footer">
        <div className="sidebar-user"><Av initials={user.avatar} size={33}/><div className="su-info"><span className="su-name">{user.name}</span><span className="su-role">{user.role}</span></div></div>
        <button className="logout-btn" onClick={onLogout} title="Log out">↩</button>
      </div>
    </aside>
  );
}

// ── DASHBOARD ─────────────────────────────────────
function DashboardView({user,docs}) {
  const stats=[
    {icon:'📄',label:'Documents',value:docs.length,c:'#7c3aed'},
    {icon:'💬',label:'Comments',value:Object.values(INIT_COMMENTS).flat().length,c:'#8b5cf6'},
    {icon:'👥',label:'Active Users',value:MOCK_USERS.filter(u=>u.status==='active').length,c:'#6d28d9'},
    {icon:'🏢',label:'Departments',value:MOCK_DEPARTMENTS.length,c:'#a78bfa'},
  ];
  const sColor={published:'green',draft:'gray',review:'yellow'};
  return (
    <div className="view-content">
      <div className="view-header">
        <div><h1 className="view-title">Welcome back, {user.name.split(' ')[0]} 👋</h1><p className="view-subtitle">Here's what's happening in your workspace today.</p></div>
      </div>
      <div className="stats-grid">
        {stats.map(s=>(
          <div className="stat-card" key={s.label} style={{'--acc':s.c}}>
            <div className="stat-emoji">{s.icon}</div>
            <div><div className="stat-value">{s.value}</div><div className="stat-label">{s.label}</div></div>
          </div>
        ))}
      </div>
      <div className="dashboard-grid">
        <div className="dash-card">
          <h3 className="dcard-title">Recent Documents</h3>
          {docs.slice(0,4).map(d=>(
            <div className="recent-row" key={d.id}>
              <div className="rr-icon">📄</div>
              <div className="rr-info"><span className="rr-name">{d.title}</span><span className="rr-meta">{d.category} · {d.updated}</span></div>
              <Bdg c={sColor[d.status]}>{d.status}</Bdg>
            </div>
          ))}
        </div>
        <div className="dash-card">
          <h3 className="dcard-title">Microservices Status</h3>
          {[{name:'Gateway Service',port:'8080'},{name:'Document Service',port:'8081'},{name:'Comment Service',port:'8082'},{name:'Orchestration Service',port:'8083'}].map(s=>(
            <div className="svc-row" key={s.name}>
              <div className="svc-dot"/><span className="svc-name">{s.name}</span><span className="svc-port">:{s.port}</span><Bdg c="green">Online</Bdg>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── DOCUMENTS LIST ────────────────────────────────
function DocumentsView({user,docs,setDocs}) {
  const [search,setSearch]=useState('');
  const [catF,setCatF]=useState('All');
  const [stF,setStF]=useState('All');
  const [page,setPage]=useState(1);
  const [showUp,setShowUp]=useState(false);
  const [selDoc,setSelDoc]=useState(null);
  const [toast,setToast]=useState(null);
  const PP=5;
  const filtered=docs.filter(d=>{
    const ms=d.title.toLowerCase().includes(search.toLowerCase())||d.owner.toLowerCase().includes(search.toLowerCase());
    const mc=catF==='All'||d.category===catF;
    const ms2=stF==='All'||d.status===stF;
    return ms&&mc&&ms2;
  });
  const tp=Math.ceil(filtered.length/PP);
  const pg=filtered.slice((page-1)*PP,page*PP);
  const sColor={published:'green',draft:'gray',review:'yellow'};
  const showT=msg=>{setToast(msg);setTimeout(()=>setToast(null),3000);};

  if(selDoc) return <DocDetailView doc={selDoc} onBack={()=>setSelDoc(null)} user={user} showT={showT}/>;

  return (
    <div className="view-content">
      {toast&&<Tst msg={toast} onClose={()=>setToast(null)}/>}
      <div className="view-header">
        <div><h1 className="view-title">Documents</h1><p className="view-subtitle">{filtered.length} documents</p></div>
        <button className="btn-primary" onClick={()=>setShowUp(true)}>+ Upload Document</button>
      </div>
      <div className="filter-bar">
        <div className="search-box"><span>🔍</span><input placeholder="Search documents…" value={search} onChange={e=>{setSearch(e.target.value);setPage(1);}}/></div>
        <select value={catF} onChange={e=>{setCatF(e.target.value);setPage(1);}}><option value="All">All Categories</option>{CATEGORIES.map(c=><option key={c}>{c}</option>)}</select>
        <select value={stF} onChange={e=>{setStF(e.target.value);setPage(1);}}><option value="All">All Status</option><option>published</option><option>draft</option><option>review</option></select>
      </div>
      <div className="table-card">
        <table className="data-table">
          <thead><tr><th>Document</th><th>Category</th><th>Owner</th><th>Ver.</th><th>Updated</th><th>Status</th><th>Size</th><th/></tr></thead>
          <tbody>
            {pg.map(d=>(
              <tr key={d.id} className="trow" onClick={()=>setSelDoc(d)}>
                <td><div style={{display:'flex',alignItems:'center',gap:8}}><span style={{fontSize:'1.2rem'}}>📄</span><span className="doc-name">{d.title}</span></div></td>
                <td><Bdg>{d.category}</Bdg></td>
                <td><div style={{display:'flex',alignItems:'center',gap:7}}><Av initials={d.owner.split(' ').map(n=>n[0]).join('')} size={26}/><span style={{fontSize:'0.83rem'}}>{d.owner}</span></div></td>
                <td><span className="vbadge">v{d.version}</span></td>
                <td style={{color:'var(--muted)',fontSize:'0.83rem'}}>{d.updated||d.updated_at}</td>
                <td onClick={e => e.stopPropagation()}>
                  {user.role === 'admin' ? (
                    <select
                      value={d.status}
                      onChange={e => setDocs(docs => docs.map(doc => doc.id === d.id ? { ...doc, status: e.target.value } : doc))}
                      className="status-select"
                      style={{ '--sc': sColor[d.status] }}
                    >
                      <option value="published">published</option>
                      <option value="draft">draft</option>
                      <option value="review">review</option>
                    </select>
                  ) : (
                    <Bdg c={sColor[d.status]}>{d.status}</Bdg>
                  )}
                </td>                
                <td style={{color:'var(--muted)',fontSize:'0.83rem'}}>{d.size}</td>
                <td onClick={e=>e.stopPropagation()}><button className="icon-act">⬇</button></td>
              </tr>
            ))}
            {pg.length===0&&<tr><td colSpan={8}><div className="empty-st">No documents match your filters.</div></td></tr>}
          </tbody>
        </table>
      </div>
      {tp>1&&<div className="pagination"><button disabled={page===1} onClick={()=>setPage(p=>p-1)}>← Prev</button>{Array.from({length:tp},(_,i)=><button key={i} className={page===i+1?'active':''} onClick={()=>setPage(i+1)}>{i+1}</button>)}<button disabled={page===tp} onClick={()=>setPage(p=>p+1)}>Next →</button></div>}
      <UploadModal open={showUp} onClose={()=>setShowUp(false)} user={user} onUpload={async (meta, file)=>{
        try {
          const newDoc = await uploadDocument(file, meta);
          setDocs(d=>[newDoc,...d]);
          setShowUp(false);
          showT('Document uploaded!');
        } catch(e) {
          // Backend unreachable — add locally so demo still works
          const localDoc = {
            id: Date.now(),
            ...meta,
            size: file ? `${(file.size/1048576).toFixed(1)} MB` : '0.1 MB',
            created: new Date().toISOString().slice(0,10),
            updated: new Date().toISOString().slice(0,10),
            updated_at: new Date().toISOString().slice(0,10),
            version: 1,
            tags: meta.tags || [],
          };
          setDocs(d=>[localDoc,...d]);
          setShowUp(false);
          showT('Saved locally (backend offline)');
        }
      }}/>
    </div>
  );
}

// ── UPLOAD MODAL ──────────────────────────────────
function UploadModal({open,onClose,onUpload,user}) {
  const [title,setTitle]=useState('');
  const [cat,setCat]=useState('Finance');
  const [dept,setDept]=useState('Engineering');
  const [tags,setTags]=useState('');
  const [file,setFile]=useState(null);
  const [drag,setDrag]=useState(false);
  const ref=useRef();
  const reset=()=>{setTitle('');setCat('Finance');setTags('');setFile(null);};
  return (
    <Modal open={open} onClose={()=>{onClose();reset();}} title="Upload Document" width={560}>
      <div className={`upload-area${drag?' drag':''}`} onDragOver={e=>{e.preventDefault();setDrag(true);}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);setFile(e.dataTransfer.files[0]);}} onClick={()=>ref.current.click()}>
        <input ref={ref} type="file" hidden onChange={e=>setFile(e.target.files[0])}/>
        <div className="up-icon">📂</div>
        {file?<p className="up-name">{file.name}</p>:<p>Drag & drop or <strong>click to browse</strong></p>}
        <p className="up-hint">PDF, DOCX, XLSX up to 50 MB</p>
      </div>
      <div className="form-grid">
        <div className="form-group full"><label>Document Title *</label><input value={title} onChange={e=>setTitle(e.target.value)} placeholder="Enter title"/></div>
        <div className="form-group"><label>Category</label><select value={cat} onChange={e=>setCat(e.target.value)}>{CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></div>
        <div className="form-group"><label>Department</label><select value={dept} onChange={e=>setDept(e.target.value)}>{MOCK_DEPARTMENTS.map(d=><option key={d.id}>{d.name}</option>)}</select></div>
        <div className="form-group full"><label>Tags (comma-separated)</label><input value={tags} onChange={e=>setTags(e.target.value)} placeholder="report, Q1…"/></div>
      </div>
      <div className="modal-footer">
        <button className="btn-ghost" onClick={()=>{onClose();reset();}}>Cancel</button>
        <button className="btn-primary" disabled={!title||!file} onClick={()=>onUpload({title,category:cat,department:dept,tags:tags.split(',').map(t=>t.trim()).filter(Boolean),owner:user.name,status:'draft'}, file)}>Upload</button>
      </div>
    </Modal>
  );
}

// ── DOC DETAIL ────────────────────────────────────
function DocDetailView({doc,onBack,user,showT}) {
  const [comments,setComments]=useState([]);
  const [nc,setNc]=useState('');
  useEffect(() => {
    listComments(doc.id)
      .then(setComments)
      .catch(()=>setComments(INIT_COMMENTS[doc.id]||[]));
  }, [doc.id]);
  const [tab,setTab]=useState('info');
  const [showNV,setShowNV]=useState(false);
  const [vNote,setVNote]=useState('');
  const [versions,setVersions]=useState(INIT_VERSIONS[doc.id]||[{version:doc.version,date:doc.updated||doc.updated_at,author:doc.owner,note:'Current version',size:doc.size}]);
  const sColor={published:'green',draft:'gray',review:'yellow'};
  const addComment=async()=>{
      if(!nc.trim())return;
      try {
        const saved = await apiAddComment(doc.id, user.name, user.avatar, nc);
        setComments(c=>[...c, saved]);
        setNc('');
      } catch(e) {
        // Backend offline — add locally so demo still works
        const local = { id: Date.now(), document_id: doc.id, user_name: user.name, user_avatar: user.avatar, text: nc.trim(), resolved: false, created_at: new Date().toLocaleString() };
        setComments(c=>[...c, local]);
        setNc('');
      }
  };  
  const addVer=()=>{setVersions(v=>[...v,{version:v.length+1,date:new Date().toISOString().slice(0,10),author:user.name,note:vNote||'New version',size:doc.size}]);setVNote('');setShowNV(false);showT('New version created!');};
  return (
    <div className="view-content">
      <div className="view-header">
        <div style={{display:'flex',alignItems:'center',gap:12}}>
          <button className="btn-ghost" onClick={onBack}>← Back</button>
          <div><h1 className="view-title" style={{fontSize:'1.35rem'}}>{doc.title}</h1><div style={{display:'flex',gap:8,marginTop:4}}><Bdg>{doc.category}</Bdg><Bdg c={sColor[doc.status]}>{doc.status}</Bdg><span className="vbadge">v{versions[versions.length-1].version}</span></div></div>
        </div>
        <button className="btn-secondary" onClick={()=>setShowNV(true)}>+ New Version</button>
      </div>
      <div className="tab-bar">
        {['info','comments','versions'].map(t=><button key={t} className={`tab-btn${tab===t?' active':''}`} onClick={()=>setTab(t)}>{t==='info'?'📋 Metadata':t==='comments'?`💬 Comments (${comments.length})`:`🕐 Versions (${versions.length})`}</button>)}
      </div>
      {tab==='info'&&(
        <div className="meta-card">
          <div className="meta-grid">
            {[['Title',doc.title],['Category',doc.category],['Department',doc.department],['Owner',doc.owner],['Created',doc.created],['Updated',doc.updated],['Size',doc.size],['Tags',doc.tags?.join(', ')||'—']].map(([k,v])=>(
              <div className="meta-item" key={k}><span className="meta-key">{k}</span><span className="meta-val">{v}</span></div>
            ))}
          </div>
          <div className="doc-preview"><div style={{fontSize:'3rem'}}>📄</div><p style={{color:'var(--muted)',marginTop:8}}>Document preview</p><button className="btn-ghost" style={{marginTop:12}}>⬇ Download</button></div>
        </div>
      )}
      {tab==='comments'&&(
        <div className="comments-wrap">
          <div className="comments-list">
            {comments.length===0&&<div className="empty-st">No comments yet. Be first!</div>}
            {comments.map(c=>(
              <div key={c.id} className={`comment-item${c.resolved?' resolved':''}`}>
                <Av initials={c.user_avatar||c.avatar||'?'} size={36}/><div className="cb"><div className="ch"><strong>{c.user_name||c.user}</strong><span className="ct">{c.created_at||c.time}</span>{c.resolved&&<Bdg c="green">Resolved</Bdg>}</div><p className="ctxt">{c.text}</p></div>
              </div>
            ))}
          </div>
          <div className="comment-input">
            <Av initials={user.avatar} size={36}/>
            <div className="ci-box"><textarea value={nc} onChange={e=>setNc(e.target.value)} placeholder="Add a comment… (Ctrl+Enter to post)" rows={3} onKeyDown={e=>{if(e.key==='Enter'&&e.ctrlKey)addComment();}}/><div style={{display:'flex',justifyContent:'flex-end',marginTop:8}}><button className="btn-primary" disabled={!nc.trim()} onClick={addComment}>Post</button></div></div>
          </div>
        </div>
      )}
      {tab==='versions'&&(
        <div className="versions-list">
          {versions.map((v,i)=>(
            <div key={v.version} className={`ver-item${i===versions.length-1?' current':''}`}>
              <div className="ver-dot"/><div className="ver-body"><div className="ver-hd"><span className="ver-lbl">Version {v.version}</span>{i===versions.length-1&&<Bdg>Current</Bdg>}</div><p className="ver-note">{v.note}</p><div className="ver-meta">{v.author} · {v.date} · {v.size}</div>{i<versions.length-1&&<button className="btn-ghost btn-sm" style={{marginTop:8}}>↩ Restore</button>}</div>
            </div>
          ))}
        </div>
      )}
      <Modal open={showNV} onClose={()=>setShowNV(false)} title="Create New Version">
        <div className="form-group"><label>Version Notes</label><textarea value={vNote} onChange={e=>setVNote(e.target.value)} rows={3} placeholder="What changed?"/></div>
        <div className="upload-area" style={{marginTop:12}}><div className="up-icon">📂</div><p>Upload new file (optional)</p></div>
        <div className="modal-footer"><button className="btn-ghost" onClick={()=>setShowNV(false)}>Cancel</button><button className="btn-primary" onClick={addVer}>Create Version</button></div>
      </Modal>
    </div>
  );
}

// ── USERS MANAGEMENT ──────────────────────────────
function UsersView() {
  const [users,setUsers]=useState(MOCK_USERS);
  const [search,setSearch]=useState('');
  const [page,setPage]=useState(1);
  const [sel,setSel]=useState([]);
  const [showC,setShowC]=useState(false);
  const [editU,setEditU]=useState(null);
  const [showImp,setShowImp]=useState(false);
  const [toast,setToast]=useState(null);
  const [form,setForm]=useState({name:'',email:'',role:'user',department:'Engineering',status:'active'});
  const PP=5;
  const filtered=users.filter(u=>u.name.toLowerCase().includes(search.toLowerCase())||u.email.toLowerCase().includes(search.toLowerCase()));
  const tp=Math.ceil(filtered.length/PP);
  const pg=filtered.slice((page-1)*PP,page*PP);
  const showT=msg=>{setToast(msg);setTimeout(()=>setToast(null),3000);};
  const toggle=id=>setSel(s=>s.includes(id)?s.filter(x=>x!==id):[...s,id]);
  const tAll=()=>setSel(sel.length===pg.length?[]:pg.map(u=>u.id));
  const bulkSusp=()=>{setUsers(u=>u.map(usr=>sel.includes(usr.id)?{...usr,status:'suspended'}:usr));setSel([]);showT(`${sel.length} user(s) suspended.`);};
  const bulkExp=()=>{
    const rows=[['Name','Email','Role','Department','Status','Joined']];
    users.filter(u=>sel.length===0||sel.includes(u.id)).forEach(u=>rows.push([u.name,u.email,u.role,u.department,u.status,u.joined]));
    const csv=rows.map(r=>r.join(',')).join('\n');
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='users.csv';a.click();showT('Exported!');
  };
  const saveU=()=>{
    if(!form.name||!form.email)return;
    if(editU){setUsers(u=>u.map(usr=>usr.id===editU.id?{...usr,...form}:usr));showT('User updated!');}
    else{setUsers(u=>[...u,{...form,id:Date.now(),avatar:form.name.split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase(),joined:new Date().toISOString().slice(0,10)}]);showT('User created!');}
    setShowC(false);setEditU(null);setForm({name:'',email:'',role:'user',department:'Engineering',status:'active'});
  };
  return (
    <div className="view-content">
      {toast&&<Tst msg={toast} onClose={()=>setToast(null)}/>}
      <div className="view-header">
        <div><h1 className="view-title">User Management</h1><p className="view-subtitle">{filtered.length} users</p></div>
        <div style={{display:'flex',gap:10}}>
          <button className="btn-ghost" onClick={()=>setShowImp(true)}>⬆ Import CSV</button>
          <button className="btn-ghost" onClick={bulkExp}>⬇ Export</button>
          <button className="btn-primary" onClick={()=>{setEditU(null);setForm({name:'',email:'',role:'user',department:'Engineering',status:'active'});setShowC(true);}}>+ Create User</button>
        </div>
      </div>
      <div className="filter-bar">
        <div className="search-box"><span>🔍</span><input placeholder="Search users…" value={search} onChange={e=>{setSearch(e.target.value);setPage(1);}}/></div>
        {sel.length>0&&<div className="bulk-actions"><span>{sel.length} selected</span><button className="btn-warning" onClick={bulkSusp}>Suspend</button><button className="btn-ghost" onClick={bulkExp}>Export</button><button className="btn-ghost" onClick={()=>setSel([])}>Clear</button></div>}
      </div>
      <div className="table-card">
        <table className="data-table">
          <thead><tr><th><input type="checkbox" checked={sel.length===pg.length&&pg.length>0} onChange={tAll}/></th><th>User</th><th>Email</th><th>Role</th><th>Department</th><th>Status</th><th>Joined</th><th>Actions</th></tr></thead>
          <tbody>
            {pg.map(u=>(
              <tr key={u.id} className={`trow${sel.includes(u.id)?' sel':''}`}>
                <td><input type="checkbox" checked={sel.includes(u.id)} onChange={()=>toggle(u.id)} onClick={e=>e.stopPropagation()}/></td>
                <td><div style={{display:'flex',alignItems:'center',gap:10}}><Av initials={u.avatar} size={33}/><span style={{fontWeight:600,fontSize:'0.88rem'}}>{u.name}</span></div></td>
                <td style={{color:'var(--muted)',fontSize:'0.83rem'}}>{u.email}</td>
                <td><Bdg c={u.role==='admin'?'purple':'blue'}>{u.role}</Bdg></td>
                <td style={{fontSize:'0.85rem'}}>{u.department}</td>
                <td><Bdg c={u.status==='active'?'green':'red'}>{u.status}</Bdg></td>
                <td style={{color:'var(--muted)',fontSize:'0.83rem'}}>{u.joined}</td>
                <td><div style={{display:'flex',gap:6}}>
                  <button className="icon-act" onClick={()=>{setEditU(u);setForm({name:u.name,email:u.email,role:u.role,department:u.department,status:u.status});setShowC(true);}}>✏️</button>
                  <button className="icon-act" onClick={()=>{setUsers(us=>us.map(usr=>usr.id===u.id?{...usr,status:usr.status==='active'?'suspended':'active'}:usr));showT('Status toggled!');}}>{u.status==='active'?'🔒':'🔓'}</button>
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {tp>1&&<div className="pagination"><button disabled={page===1} onClick={()=>setPage(p=>p-1)}>← Prev</button>{Array.from({length:tp},(_,i)=><button key={i} className={page===i+1?'active':''} onClick={()=>setPage(i+1)}>{i+1}</button>)}<button disabled={page===tp} onClick={()=>setPage(p=>p+1)}>Next →</button></div>}
      <Modal open={showC} onClose={()=>{setShowC(false);setEditU(null);}} title={editU?'Edit User':'Create User'}>
        <div className="form-grid">
          <div className="form-group full"><label>Full Name *</label><input value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} placeholder="Jane Doe"/></div>
          <div className="form-group full"><label>Email *</label><input value={form.email} onChange={e=>setForm(f=>({...f,email:e.target.value}))} placeholder="jane@dms.com"/></div>
          <div className="form-group"><label>Role</label><select value={form.role} onChange={e=>setForm(f=>({...f,role:e.target.value}))}><option value="user">User</option><option value="admin">Admin</option></select></div>
          <div className="form-group"><label>Department</label><select value={form.department} onChange={e=>setForm(f=>({...f,department:e.target.value}))}>{MOCK_DEPARTMENTS.map(d=><option key={d.id}>{d.name}</option>)}</select></div>
          <div className="form-group"><label>Status</label><select value={form.status} onChange={e=>setForm(f=>({...f,status:e.target.value}))}><option value="active">Active</option><option value="suspended">Suspended</option></select></div>
        </div>
        <div className="modal-footer"><button className="btn-ghost" onClick={()=>{setShowC(false);setEditU(null);}}>Cancel</button><button className="btn-primary" onClick={saveU}>{editU?'Save':'Create'}</button></div>
      </Modal>
      <ImportWizard open={showImp} onClose={()=>setShowImp(false)} onImport={imp=>{setUsers(u=>[...u,...imp]);setShowImp(false);showT(`${imp.length} users imported!`);}}/>
    </div>
  );
}

// ── IMPORT WIZARD ─────────────────────────────────
function ImportWizard({open,onClose,onImport}) {
  const [step,setStep]=useState(1);
  const [csv,setCsv]=useState('');
  const [preview,setPreview]=useState([]);
  const parse=()=>{
    const lines=csv.trim().split('\n').filter(Boolean);
    const p=lines.slice(1).map((line,i)=>{const [n,e,r,d]=line.split(',').map(s=>s.trim());return{id:Date.now()+i,name:n||'Unknown',email:e||'',role:r||'user',department:d||'Engineering',status:'active',avatar:(n||'U').split(' ').map(x=>x[0]).join('').slice(0,2).toUpperCase(),joined:new Date().toISOString().slice(0,10)};});
    setPreview(p);setStep(2);
  };
  const reset=()=>{setStep(1);setCsv('');setPreview([]);};
  return (
    <Modal open={open} onClose={()=>{onClose();reset();}} title="Import Users from CSV" width={600}>
      <div className="wizard-steps">{['Upload CSV','Preview','Confirm'].map((s,i)=><div key={s} className={`wz-step${step>i?' done':''}${step===i+1?' active':''}`}><div className="wz-dot">{step>i+1?'✓':i+1}</div><span>{s}</span></div>)}</div>
      {step===1&&<><p style={{marginBottom:12,color:'var(--muted)',fontSize:'0.9rem'}}>Columns: Name, Email, Role, Department</p><textarea value={csv} onChange={e=>setCsv(e.target.value)} rows={6} placeholder={"Name,Email,Role,Department\nJane Doe,jane@dms.com,user,Engineering"} style={{width:'100%',fontFamily:'monospace',fontSize:'0.85rem',padding:'10px',border:'1.5px solid var(--border)',borderRadius:8,resize:'vertical',background:'var(--surface-2)',color:'var(--text)'}}/><div className="modal-footer"><button className="btn-ghost" onClick={()=>{onClose();reset();}}>Cancel</button><button className="btn-primary" onClick={parse} disabled={!csv.trim()}>Parse →</button></div></>}
      {step===2&&<><p style={{marginBottom:12,color:'var(--muted)',fontSize:'0.9rem'}}>{preview.length} users ready:</p><div style={{maxHeight:220,overflowY:'auto',border:'1px solid var(--border)',borderRadius:8}}><table className="data-table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Dept</th></tr></thead><tbody>{preview.map(u=><tr key={u.id}><td>{u.name}</td><td style={{fontSize:'0.8rem'}}>{u.email}</td><td><Bdg c="blue">{u.role}</Bdg></td><td>{u.department}</td></tr>)}</tbody></table></div><div className="modal-footer"><button className="btn-ghost" onClick={()=>setStep(1)}>← Back</button><button className="btn-primary" onClick={()=>setStep(3)}>Confirm →</button></div></>}
      {step===3&&<><div style={{textAlign:'center',padding:'2rem'}}><div style={{fontSize:'3rem',marginBottom:12}}>✅</div><h3 style={{marginBottom:8}}>Ready to Import</h3><p style={{color:'var(--muted)'}}>This will add {preview.length} new users.</p></div><div className="modal-footer"><button className="btn-ghost" onClick={()=>setStep(2)}>← Back</button><button className="btn-primary" onClick={()=>{onImport(preview);reset();}}>Import Users</button></div></>}
    </Modal>
  );
}

// ── DEPARTMENTS ───────────────────────────────────
function DepartmentsView() {
  const [depts,setDepts]=useState(MOCK_DEPARTMENTS);
  const [showC,setShowC]=useState(false);
  const [showA,setShowA]=useState(null);
  const [form,setForm]=useState({name:'',head:''});
  const [aUser,setAUser]=useState('');
  const [toast,setToast]=useState(null);
  const showT=msg=>{setToast(msg);setTimeout(()=>setToast(null),3000);};
  return (
    <div className="view-content">
      {toast&&<Tst msg={toast} onClose={()=>setToast(null)}/>}
      <div className="view-header"><div><h1 className="view-title">Departments</h1><p className="view-subtitle">{depts.length} departments</p></div><button className="btn-primary" onClick={()=>setShowC(true)}>+ New Department</button></div>
      <div className="dept-grid">
        {depts.map(dept=>(
          <div className="dept-card" key={dept.id} style={{'--dc':dept.color}}>
            <div className="dept-bar"/>
            <div className="dept-body">
              <div className="dept-hd"><h3 className="dept-name">{dept.name}</h3><button className="icon-act" onClick={()=>setShowA(dept)}>👥</button></div>
              <p className="dept-head-lbl">Head: <strong>{dept.head||'—'}</strong></p>
              <div className="dept-stats"><span>👤 {dept.members}</span><span>📄 {dept.docs}</span></div>
              <div className="dept-members">{MOCK_USERS.filter(u=>u.department===dept.name).map(u=><div key={u.id} title={u.name}><Av initials={u.avatar} size={28}/></div>)}</div>
            </div>
          </div>
        ))}
      </div>
      <Modal open={showC} onClose={()=>setShowC(false)} title="Create Department">
        <div className="form-group"><label>Name *</label><input value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} placeholder="e.g. Sales"/></div>
        <div className="form-group"><label>Head</label><select value={form.head} onChange={e=>setForm(f=>({...f,head:e.target.value}))}><option value="">Select…</option>{MOCK_USERS.map(u=><option key={u.id} value={u.name}>{u.name}</option>)}</select></div>
        <div className="modal-footer"><button className="btn-ghost" onClick={()=>setShowC(false)}>Cancel</button><button className="btn-primary" onClick={()=>{if(!form.name)return;setDepts(d=>[...d,{id:Date.now(),...form,members:0,docs:0,color:'#7c3aed'}]);setForm({name:'',head:''});setShowC(false);showT('Department created!');}} >Create</button></div>
      </Modal>
      <Modal open={!!showA} onClose={()=>setShowA(null)} title={`Assign Users — ${showA?.name}`}>
        <p style={{color:'var(--muted)',marginBottom:12,fontSize:'0.9rem'}}>Current members:</p>
        <div style={{display:'flex',flexDirection:'column',gap:8,marginBottom:16}}>
          {MOCK_USERS.filter(u=>u.department===showA?.name).map(u=><div key={u.id} style={{display:'flex',alignItems:'center',gap:10,padding:'8px 12px',background:'var(--surface-2)',borderRadius:8}}><Av initials={u.avatar} size={28}/><span style={{fontSize:'0.88rem'}}>{u.name}</span><Bdg c={u.status==='active'?'green':'red'}>{u.status}</Bdg></div>)}
        </div>
        <div className="form-group"><label>Add user</label><select value={aUser} onChange={e=>setAUser(e.target.value)}><option value="">Select…</option>{MOCK_USERS.filter(u=>u.department!==showA?.name).map(u=><option key={u.id} value={u.name}>{u.name}</option>)}</select></div>
        <div className="modal-footer"><button className="btn-ghost" onClick={()=>setShowA(null)}>Close</button><button className="btn-primary" disabled={!aUser} onClick={()=>{showT(`${aUser} assigned to ${showA?.name}`);setAUser('');setShowA(null);}}>Assign</button></div>
      </Modal>
    </div>
  );
}

// ── CATEGORIES ────────────────────────────────────
function CategoriesView() {
  const [cats,setCats]=useState(CATEGORIES.map((c,i)=>({id:i+1,name:c,docs:MOCK_DOCS_INIT.filter(d=>d.category===c).length,desc:`Documents related to ${c.toLowerCase()}.`})));
  const [showC,setShowC]=useState(false);
  const [editC,setEditC]=useState(null);
  const [form,setForm]=useState({name:'',desc:''});
  const [toast,setToast]=useState(null);
  const showT=msg=>{setToast(msg);setTimeout(()=>setToast(null),3000);};
  return (
    <div className="view-content">
      {toast&&<Tst msg={toast} onClose={()=>setToast(null)}/>}
      <div className="view-header"><div><h1 className="view-title">Categories</h1><p className="view-subtitle">{cats.length} categories</p></div><button className="btn-primary" onClick={()=>{setEditC(null);setForm({name:'',desc:''});setShowC(true);}}>+ New Category</button></div>
      <div className="table-card">
        <table className="data-table">
          <thead><tr><th>Name</th><th>Description</th><th>Documents</th><th>Actions</th></tr></thead>
          <tbody>
            {cats.map(c=>(
              <tr key={c.id} className="trow">
                <td><div style={{display:'flex',alignItems:'center',gap:8}}><div className="cat-dot"/><strong>{c.name}</strong></div></td>
                <td style={{color:'var(--muted)',fontSize:'0.85rem'}}>{c.desc}</td>
                <td><span className="vbadge">{c.docs}</span></td>
                <td><div style={{display:'flex',gap:6}}>
                  <button className="icon-act" onClick={()=>{setEditC(c);setForm({name:c.name,desc:c.desc});setShowC(true);}}>✏️</button>
                  <button className="icon-act" onClick={()=>{setCats(cs=>cs.filter(x=>x.id!==c.id));showT('Deleted!');}}>🗑️</button>
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Modal open={showC} onClose={()=>{setShowC(false);setEditC(null);}} title={editC?'Edit Category':'New Category'}>
        <div className="form-group"><label>Name *</label><input value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} placeholder="e.g. Legal"/></div>
        <div className="form-group"><label>Description</label><textarea value={form.desc} onChange={e=>setForm(f=>({...f,desc:e.target.value}))} rows={3} placeholder="What belongs here?"/></div>
        <div className="modal-footer"><button className="btn-ghost" onClick={()=>{setShowC(false);setEditC(null);}}>Cancel</button><button className="btn-primary" onClick={()=>{if(!form.name)return;if(editC){setCats(cs=>cs.map(c=>c.id===editC.id?{...c,...form}:c));showT('Updated!');}else{setCats(cs=>[...cs,{id:Date.now(),...form,docs:0}]);showT('Created!');}setShowC(false);setEditC(null);}}>{editC?'Save':'Create'}</button></div>
      </Modal>
    </div>
  );
}

// ── ROOT ──────────────────────────────────────────
export default function App() {
  const [user,setUser]=useState(null);
  const [view,setView]=useState('dashboard');
  const [docs,setDocs]=useState([]);
  useEffect(()=>{
    if(user) listDocuments().then(setDocs).catch(()=>setDocs(MOCK_DOCS_INIT));
  },[user]);

  if(!user) return <LoginPage onLogin={u=>{setUser(u);setView('dashboard');}}/>;

  const render=()=>{
    switch(view){
      case 'dashboard': return <DashboardView user={user} docs={docs}/>;
      case 'documents': return <DocumentsView user={user} docs={docs} setDocs={setDocs}/>;
      case 'users':     return user.role==='admin'?<UsersView/>:null;
      case 'departments': return user.role==='admin'?<DepartmentsView/>:null;
      case 'categories': return user.role==='admin'?<CategoriesView/>:null;
      default: return <DashboardView user={user} docs={docs}/>;
    }
  };

  return (
    <div className="app-shell">
      <Sidebar user={user} view={view} setView={setView} onLogout={()=>{apiLogout();setUser(null);setView('dashboard');}}/>
      <main className="app-main">{render()}</main>
    </div>         
  );
}
