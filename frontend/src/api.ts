import { categories, initialGuides, minutes, passwordHash, type Account, type Guide } from './data'

export const live = !!import.meta.env.VITE_API_BASE
export type User = {id:string; username:string; email:string; role:'reader'|'author'|'moderator'}
export type Article = {
  id:string; author_id:string; author:string; title:string; category:string; category_id:string; tags:string[]
  cover:string; contacts:string; blocks:{type:'paragraph'|'note';text:string;position:number}[]
  status:'draft'|'published'|'archived'; is_edited:boolean; is_bookmarked:boolean; is_available:boolean
  views:number; reading_time:number; created_at:string
}
export class ApiError extends Error {
  constructor(public status:number, message:string, public fields:Record<string,string> = {}) { super(message) }
}
export function read<T>(key:string, fallback:T):T {
  return JSON.parse(localStorage.getItem('fefu.'+key) || 'null') ?? fallback
}
export function store(key:string,value:unknown) {localStorage.setItem('fefu.'+key,JSON.stringify(value))}
export async function api<T>(path:string,method='GET',body?:unknown):Promise<T> {
  if (!live) return await demo(path,method,body) as T
  const file = body instanceof FormData
  const res = await fetch(import.meta.env.VITE_API_BASE.replace(/\/$/,'')+path,{
    method,credentials:'include',headers:body && !file ? {'Content-Type':'application/json'} : {},
    body:file ? body : body === undefined ? undefined : JSON.stringify(body)
  })
  const raw = await res.text()
  const data = raw ? JSON.parse(raw) : null
  if (!res.ok) throw new ApiError(res.status,data?.message || 'Ошибка запроса',data?.fields || {})
  return data
}
function seed(g:Guide):Article {
  return {id:g.id,author_id:g.owner,author:g.author,title:g.title,category:g.category,category_id:g.category,tags:g.tags,cover:g.cover,contacts:g.contact,
    blocks:g.blocks.map((b,position)=>({type:b.type==='note'?'note':'paragraph',text:b.text,position})),status:({'Архив':'archived','Черновик':'draft','Опубликовано':'published'} as const)[g.status],
    is_edited:false,is_bookmarked:false,is_available:true,views:g.views,reading_time:minutes(g),created_at:new Date(g.created).toISOString()}
}
type Member = User & {hash:string;saved:string[]}
async function demo(path:string,method:string,body:unknown) {
  const url = new URL(path,'http://demo.local')
  const [,area,id,action] = url.pathname.split('/')
  const old = read<Account[]>('accounts',[])
  const members = read<Member[]>('members',old.map(a=>({id:a.id,username:a.name,email:a.email,role:a.role==='Автор'?'author':'reader',hash:a.hash,saved:a.saved})))
  const me = members.find(u=>u.id===read('session',''))
  const articles = read<Article[]>('articles',read('guides',initialGuides).map(seed))
  const data = (body || {}) as Record<string,string>
  const fail = (status:number,msg:string,field?:string):never=>{throw new ApiError(status,msg,field?{[field]:msg}:{})}
  const publicUser = (u:Member):User=>({id:u.id,username:u.username,email:u.email,role:u.role})
  if(area==='demo' && id==='author' && me){
    me.role='author';store('members',members);return publicUser(me)
  }
  if(area==='moderation' && me?.role==='moderator'){
    store('articles',articles.map(a=>a.id===id?{...a,status:'archived'}:a));return
  }
  if(area==='auth') {
    if(id==='register'){
      for(const field of ['username','email','password']) if(!data[field]?.trim()) fail(400,'Заполните поле',field)
      for(const field of ['username','email'] as const) if(members.some(u=>u[field].toLowerCase()===data[field].toLowerCase())) fail(400,'Уже занято',field)
      const u:Member={id:crypto.randomUUID(),username:data.username,email:data.email.toLowerCase(),hash:await passwordHash(data.email.toLowerCase(),data.password),role:'reader',saved:[]}
      store('members',[...members,u]); return publicUser(u)
    }
    if(id==='login'){
      if(data.login==='demo-moderator' && data.password==='demo-review' && !members.some(u=>u.id==='moderator-demo')){
        members.push({id:'moderator-demo',username:'demo-moderator',email:'moderator@demo.invalid',role:'moderator',hash:await passwordHash('moderator@demo.invalid','demo-review'),saved:[]});store('members',members)
      }
      const u=members.find(u=>[u.username,u.email].some(x=>x.toLowerCase()===data.login.toLowerCase()))
      if(!u || await passwordHash(u.email,data.password)!==u.hash) throw new ApiError(400,'Неверный ник, почта или пароль',{login:'Проверьте данные',password:'Проверьте пароль'})
      store('session',u.id);return publicUser(u)
    }
    if(!me) return fail(401,'Войдите в аккаунт')
    if(id==='logout'){store('session','');return}
    return publicUser(me)
  }
  if(area==='categories') return categories.map(name=>({id:name,name}))
  const list=articles.map(a=>({...a,is_bookmarked:!!me?.saved.includes(a.id),is_available:a.status==='published'}))
  if(area==='me'){
    if(!me) return fail(401,'Войдите в аккаунт')
    if(id==='bookmarks') return list.filter(a=>a.is_bookmarked)
    if(me.role!=='author') return fail(403,'Нужна роль автора')
    return list.filter(a=>a.author_id===me.id && a.status===url.searchParams.get('status'))
  }
  if(!id && method==='GET'){
    const q=(url.searchParams.get('search')||'').toLowerCase()
    return list.filter(a=>a.is_available && (!url.searchParams.get('category') || a.category_id===url.searchParams.get('category')) && [a.title,...a.blocks.map(b=>b.text)].join(' ').toLowerCase().includes(q)).sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)).slice((Number(url.searchParams.get('page')||1)-1)*12,Number(url.searchParams.get('page')||1)*12)
  }
  const a=list.find(a=>String(a.id)===id)
  function save(item:Article){store('articles',[item,...articles.filter(x=>x.id!==item.id)]);return item}
  if(a && method==='GET'){
    if(!a.is_available && a.author_id!==me?.id) return fail(404,'Статья недоступна')
    return save({...a,views:a.views+1})
  }
  if(!me) return fail(401,'Войдите в аккаунт')
  if(a && action==='bookmark'){
    me.saved=me.saved.filter(x=>x!==a.id)
    if(method==='POST' && a.is_available) me.saved.push(a.id)
    store('members',members);return
  }
  if(me.role!=='author') return fail(403,'Нужна роль автора')
  if(id && !a) return fail(404,'Статья недоступна')
  if(a && a.author_id!==me.id) return fail(403,'Нет прав')
  if(action && a){
    const transitions={publish:['draft','published'],archive:['published','archived'],restore:['archived','draft']} as const
    const transition=transitions[action as keyof typeof transitions]
    if(!transition || a.status!==transition[0]) return fail(400,'Недопустимый переход')
    if(action==='publish' && !a.blocks.some(b=>b.text.trim())) return fail(400,'Добавьте текст','blocks')
    return save({...a,status:transition[1]})
  }
  const fields=body as Pick<Article,'title'|'category_id'|'cover'|'contacts'|'tags'|'blocks'>
  if(!fields.title.trim()) return fail(400,'Введите название','title')
  const base=a || {...seed(initialGuides[0]),id:crypto.randomUUID(),author:me.username,author_id:me.id,status:'draft' as const,views:0,created_at:new Date().toISOString()}
  return save({...base,...fields,category:fields.category_id,is_edited:base.is_edited||base.status==='published',reading_time:Math.max(1,Math.ceil(fields.blocks.map(b=>b.text).join(' ').trim().split(/\s+/).length/180))})
}
