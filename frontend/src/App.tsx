import {useEffect,useState} from 'react'
import Auth from './Auth'
import Editor from './Editor'
import Icon,{type IconName} from './Icon'
import {api,ApiError,live,read,store,type User,type Article} from './api'

type Status=Article['status']
const labels:Record<Status,string>={draft:'Черновики',published:'Опубликовано',archived:'Архив'}
const go=(route:string)=>{location.hash=route}
const routeNow=()=>location.hash.slice(1)||'feed'
const menu:{id:string;title:string;icon:IconName}[]=[
  {id:'feed',title:'Лента гайдов',icon:'feed'},{id:'saved',title:'В закладках',icon:'bookmark'},
  {id:'read',title:'Прочитано',icon:'read'},{id:'mine',title:'Мои публикации',icon:'pen'},
  {id:'moderation',title:'Модерация',icon:'feed'}]
type Remark={author:string;text:string}
type Report={id:string;article:string;title:string;text:string;status:string}
export default function App(){
  const [route,setRoute]=useState(routeNow),[page,id]=route.split('/')
  const [user,setUser]=useState<User|null>(null),[ready,setReady]=useState(false)
  const [categories,setCategories]=useState<{id:string;name:string}[]>([])
  const [items,setItems]=useState<Article[]>([]),[detail,setDetail]=useState<Article>()
  const [query,setQuery]=useState(''),[category,setCategory]=useState(''),[sort,setSort]=useState('Новые')
  const [tab,setTab]=useState<Status>('draft'),[limit,setLimit]=useState(12)
  const [loading,setLoading]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('')
  const [back,setBack]=useState('feed'),[revision,refresh]=useState(0),[busy,setBusy]=useState(false)
  const key='history.'+user?.id
  const history=read<Article[]>(key,[])
  const demoArticles=live?[]:read<Article[]>('articles',[])
  const remarks=read<Remark[]>('comments.'+id,[])
  const reports=read<Report[]>('reports',[])
  const section=menu.find(m=>m.id===page)
  const allowedMenu=menu.filter(m=>(m.id!=='mine'||user?.role==='author')&&(m.id!=='moderation'||user?.role==='moderator'))
  const protectedPage=['edit','saved','mine','read','moderation','profile'].includes(page)
  useEffect(()=>{
    function change(){setRoute(routeNow());setError('');setLimit(12);window.scrollTo(0,0)}
    window.addEventListener('hashchange',change)
    Promise.all([api<User>('/auth/me').then(setUser).catch(e=>{if(e.status!==401)throw e}),api<typeof categories>('/categories').then(setCategories)])
      .catch(e=>setError(e.message)).finally(()=>setReady(true))
    return ()=>window.removeEventListener('hashchange',change)
  },[])
  useEffect(()=>{
    if(!ready)return
    let active=true
    setLoading(true);setDetail(undefined);setItems([])
    async function load(){
      if(page==='article'||(page==='edit'&&id&&user?.role==='author')){
        const result=await api<Article>('/articles/'+encodeURIComponent(id))
        if(active)setDetail(result)
      }else if(page==='feed'){
        const all:Article[]=[]
        for(let n=1;active;n++){
          const params=new URLSearchParams({search:query,category,page:String(n)})
          const batch=await api<Article[]>('/articles?'+params)
          if(!batch.length)break
          const known=new Set(all.map(a=>a.id))
          const more=batch.filter(a=>!known.has(a.id))
          all.push(...more)
          if(!more.length)break
        }
        if(active)setItems(all)
      }else if(user && (page==='saved'||(page==='mine'&&user.role==='author'))){
        const result=await api<Article[]>(page==='saved'?'/me/bookmarks':'/me/articles?status='+tab)
        if(active)setItems(result)
      }
    }
    const timer=setTimeout(()=>load().catch(e=>{if(active)setError(e.message)}).finally(()=>{if(active)setLoading(false)}),page==='feed'?150:0)
    return ()=>{active=false;clearTimeout(timer)}
  },[route,ready,user?.id,category,query,tab,revision])
  async function act(task:()=>Promise<void>){
    setBusy(true);setError('');setNotice('')
    try{await task()}catch(e){if(e instanceof ApiError&&e.status===401){setUser(null);setBack(route);go('login')}else setError((e as Error).message)}finally{setBusy(false)}
  }
  function bookmark(a:Article){
    if(!user){setBack(route);go('login');return}
    act(async()=>{await api('/articles/'+a.id+'/bookmark',a.is_bookmarked?'DELETE':'POST')
      const next={...a,is_bookmarked:!a.is_bookmarked}
      setItems(items.map(x=>x.id===a.id?next:x).filter(x=>page!=='saved'||x.is_bookmarked));if(detail)setDetail(next)
    })
  }
  function tools(a:Article){return <div className="actions tools"><button onClick={()=>go('edit/'+a.id)}>Редактировать</button>{a.status!=='draft'&&<button disabled={busy} onClick={()=>act(async()=>{
    const archive=a.status==='published'
    if(archive&&!confirm('Отправить статью в архив?'))return
    await api('/articles/'+a.id+(archive?'/archive':'/restore'),'POST')
    setTab(archive?'archived':'draft');go('mine');refresh(v=>v+1)
  })}>{a.status==='published'?'В архив':'Вернуть в черновики'}</button>}</div>}
  function card(a:Article){
    if((page==='saved'||page==='read')&&a.is_available===false)return <article key={a.id} className="card panel"><h2>{a.title}</h2><p>Недоступна</p>{page==='saved'&&<button disabled={busy} onClick={()=>bookmark({...a,is_bookmarked:true})}>Убрать из закладок</button>}</article>
    return <article className="card panel" key={a.id}><div className="byline"><span className="avatar">{a.author?.[0]}</span><b>{a.author}</b><span className="badge">{page==='mine'?labels[a.status]:'Гайд'}</span></div>
      {a.cover&&<img className="cover" src={a.cover} alt="Обложка"/>}<h2><a href={'#article/'+a.id}>{a.title}</a></h2><p className="excerpt">{a.blocks?.[0]?.text}</p>
      <div className="tags">{[a.category,...a.tags||[]].filter(Boolean).map((tag,i)=><span key={i}>#{tag}</span>)}</div>
      <div className="metrics"><span><Icon name="eye"/>{a.views}</span><span><Icon name="clock"/>{a.reading_time} мин</span>{a.status!=='draft'&&a.status!=='archived'&&<button className="save" disabled={busy} aria-label="В закладках" aria-pressed={a.is_bookmarked} onClick={()=>bookmark(a)}><Icon name="bookmark"/></button>}</div>{page==='mine'&&tools(a)}</article>
  }
  function content(){
    if(!ready||loading)return <p role="status">Загрузка…</p>
    if(page==='login'||(!user&&protectedPage))return <Auth onLogin={u=>{setUser(u);go(page==='login'?back:route)}}/>
    if(page==='moderation'&&user?.role==='moderator')return <section className="panel pad"><h1>Модерация</h1>{live?<p>Для очереди проверки требуется API модерации.</p>:<>{!reports.length&&<p>Жалоб пока нет</p>}{reports.map(r=><div key={r.id} className="block"><a href={'#article/'+r.article}>{r.title}</a><p>{r.text} · {r.status}</p>{r.status==='На проверке'&&['Одобрить','Отклонить','Скрыть'].map(action=><button key={action} onClick={()=>act(async()=>{
      if(action==='Скрыть'){await api('/moderation/'+r.article,'POST')}
      store('reports',reports.map(v=>v.id===r.id?{...v,status:action==='Скрыть'?'Скрыта':action==='Одобрить'?'Одобрена':'Отклонена'}:v));refresh(v=>v+1)
    })}>{action}</button>)}</div>)}</>}</section>
    if(section){
      if(!allowedMenu.includes(section))return <p>403 · Нет прав</p>
      const list=page==='read'?history.map(a=>{const current=demoArticles.find(x=>x.id===a.id);return current?{...a,is_available:current.status==='published'}:a}):items
      const sorted=[...list].sort((a,b)=>sort==='Популярные'?b.views-a.views:sort==='Быстро прочитать'?a.reading_time-b.reading_time:Date.parse(b.created_at)-Date.parse(a.created_at))
      return <><h1>{section.title}</h1>{page==='mine'?<div className="sort">{(Object.keys(labels) as Status[]).map(s=><button key={s} aria-pressed={tab===s} onClick={()=>setTab(s)}>{labels[s]}</button>)}</div>:<div className="sort">{['Новые','Популярные','Быстро прочитать'].map(s=><button key={s} aria-pressed={sort===s} onClick={()=>setSort(s)}>{s}</button>)}</div>}
        {sorted.slice(0,limit).map(card)}{!sorted.length&&!error&&<div className="panel pad">{page==='feed'?'Ничего не найдено':'Пока пусто'}</div>}{sorted.length>limit&&<button onClick={()=>setLimit(limit+12)}>Показать ещё</button>}</>
    }
    if(page==='profile'&&user)return <section className="panel"><div className="wave"/><div className="pad"><h1>{user.username}</h1><p>{user.email} · {({author:'Автор',reader:'Читатель',moderator:'Модератор'})[user.role]}</p><div className="profileLinks">{allowedMenu.slice(1).map(m=><button key={m.id} onClick={()=>go(m.id)}>{m.title}</button>)}</div>
      {user.role==='reader'&&<button disabled={busy} onClick={()=>act(async()=>{if(live){setNotice('Для выдачи роли обратитесь к администратору платформы.');return}setUser(await api<User>('/demo/author','POST'))})}>Стать автором</button>}
      <button disabled={busy} onClick={()=>act(async()=>{await api('/auth/logout','POST');setUser(null);go('feed')})}>Выйти из аккаунта</button></div></section>
    if(page==='edit'&&user?.role==='author'&&(!id||detail&&String(detail.author_id)===String(user.id)))return <Editor original={detail} categories={categories} done={(status,msg)=>{setNotice(msg);setTab(status);go('mine')}}/>
    if(page==='article'&&detail){
      const a=detail,wasRead=history.some(x=>x.id===a.id)
      return <article className="panel detail">{a.cover&&<img className="cover" src={a.cover} alt="Обложка"/>}<div className="pad"><a href="#feed">← Лента гайдов</a><p className="tags">{[a.category,...a.tags||[]].map((t,i)=><span key={i}>#{t}</span>)}</p><h1>{a.title}</h1><p className="muted">{a.author} · {a.reading_time} мин {a.is_edited&&'· Изменено'}</p>
        {[...a.blocks].sort((x,y)=>x.position-y.position).map(b=><div className={b.type==='note'?'note':'paragraph'} key={b.position}>{b.type==='note'&&<b>Важно</b>}<p>{b.text}</p></div>)}{a.contacts&&<p>Связаться с автором · {a.contacts}</p>}
        {a.status==='published'&&<div className="actions"><button disabled={busy} onClick={()=>bookmark(a)}>{a.is_bookmarked?'В закладках':'В закладки'}</button><button onClick={()=>{if(!user){setBack(route);go('login');return}store(key,wasRead?history.filter(x=>x.id!==a.id):[a,...history]);setNotice(wasRead?'Отметка снята':'Прочитано')}}>{wasRead?'Прочитано':'Отметить прочитанным'}</button></div>}
        {String(a.author_id)===String(user?.id)&&tools(a)}<hr/><h2>Комментарии</h2>{remarks.map((r,i)=><p key={i}><b>{r.author}</b> · {r.text}</p>)}
        {user&&a.status==='published'?<form onSubmit={e=>{e.preventDefault();const text=String(new FormData(e.currentTarget).get('text')).trim();if(text){store('comments.'+id,[...remarks,{author:user.username,text}]);e.currentTarget.reset();setNotice('Комментарий сохранён в этом браузере');setDetail({...a})}}}><label>Ваш комментарий<textarea name="text" required/></label><button className="primary">Отправить</button></form>:!user&&<button onClick={()=>{setBack(route);go('login')}}>Войти, чтобы написать комментарий</button>}
        {!live&&user&&a.status==='published'&&<button onClick={()=>{const text=prompt('Причина жалобы')?.trim();if(text){store('reports',[...reports,{id:crypto.randomUUID(),article:a.id,title:a.title,text,status:'На проверке'}]);setNotice('Жалоба отправлена')}}}>Пожаловаться</button>}</div></article>
    }
    return <section className="panel pad"><h1>{page==='edit'?'Нет доступа к редактору':'404 · Страница недоступна'}</h1><a href="#feed">Вернуться в ленту</a></section>
  }
  return <><header><div className="top"><a className="brand" href="#feed">FEFU <i>guides</i></a><label className="search"><Icon name="search"/><input aria-label="Поиск по гайдам" placeholder="Поиск по гайдам" value={query} onChange={e=>{setQuery(e.target.value);go('feed')}}/></label>{user?.role==='author'&&<button className="primary create" onClick={()=>go('edit')}><Icon name="plus"/>Создать гайд</button>}<button onClick={()=>go('profile')}><Icon name="profile"/>{user?'Профиль':'Войти'}</button></div></header>
    <div className="layout"><nav className="panel sidebar"><h3>Навигация</h3>{allowedMenu.map(m=><button className={m.id===page?'active':''} key={m.id} onClick={()=>go(m.id)}><Icon name={m.icon}/>{m.title}</button>)}</nav><main>{error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}{content()}</main>{page==='feed'&&<aside className="panel topics"><h3>Темы гайдов</h3>{[{id:'',name:'Все темы'},...categories].map(c=><button className={category===String(c.id)?'active':''} key={c.id} onClick={()=>setCategory(String(c.id))}><span className="hash">#</span>{c.name}</button>)}</aside>}</div></>
}
