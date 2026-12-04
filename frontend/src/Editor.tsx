import {useState,type FormEvent} from 'react'
import {api,live,ApiError,type Article} from './api'
type Props={original?:Article;categories:{id:string;name:string}[];done:(s:Article['status'],msg:string)=>void}
export default function Editor({original,categories,done}:Props){
  const [id,setId]=useState(original?.id)
  const [blocks,setBlocks]=useState(original?.blocks.slice().sort((a,b)=>a.position-b.position)||[])
  const [cover,setCover]=useState(original?.cover||''),[busy,setBusy]=useState(false)
  const [preview,setPreview]=useState<Record<string,string>|null>(null)
  const [error,setError]=useState(''),[fields,setFields]=useState<Record<string,string>>({})
  const status=original?.status||'draft'
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    const values=Object.fromEntries(new FormData(e.currentTarget)) as Record<string,string>
    const action=((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement)?.value
    if(action==='preview'){setPreview(values);return}
    const issues:Record<string,string>={}
    if(!values.title.trim())issues.title='Введите название'
    if(action==='publish'){
      if(!values.category_id)issues.category_id='Выберите категорию'
      if(!blocks.length||blocks.some(b=>!b.text.trim()))issues.blocks='Добавьте и заполните блоки'
    }
    setFields(issues);setError('')
    if(Object.keys(issues).length)return
    if(action==='publish'&&!confirm('Опубликовать статью в общей ленте?'))return
    setBusy(true)
    try{
      const payload={...values,title:values.title.trim(),tags:values.tags.split(',').map(t=>t.trim()).filter(Boolean),cover,blocks:blocks.map((b,position)=>({...b,position}))}
      let saved=id
      if(saved)await api('/articles/'+saved,'PATCH',payload)
      else {saved=(await api<Article>('/articles','POST',payload)).id;setId(saved)}
      if(action==='publish')await api('/articles/'+saved+'/publish','POST')
      done(action==='publish'?'published':status,action==='publish'?'Статья опубликована':'Изменения сохранены')
    }catch(err){setError((err as Error).message);if(err instanceof ApiError)setFields(err.fields)}
    finally{setBusy(false)}
  }
  function move(i:number,step:number){const next=[...blocks];[next[i],next[i+step]]=[next[i+step],next[i]];setBlocks(next)}
  async function upload(file?:File){
    if(!file)return
    setBusy(true);setError('')
    try{
      if(live){const form=new FormData();form.append('file',file);setCover((await api<{url:string}>('/upload/cover','POST',form)).url)}
      else {
        if(file.size>800000||!['image/png','image/jpeg','image/webp'].includes(file.type))throw new Error('Выберите PNG, JPEG или WebP до 800 КБ')
        setCover(await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error('Ошибка чтения файла'));reader.readAsDataURL(file)}))
      }
    }catch(err){setError((err as Error).message);setFields({cover:(err as Error).message})}finally{setBusy(false)}
  }
  return <section className="panel pad"><h1>{preview?'Предпросмотр статьи':original?'Редактировать гайд':'Новый гайд'}</h1>
    {preview&&<><h2>{preview.title}</h2>{cover&&<img className="cover" src={cover} alt="Обложка"/>}<p>{categories.find(c=>String(c.id)===preview.category_id)?.name} · {preview.tags}</p>{blocks.map((b,i)=><p key={i} className={b.type==='note'?'note':'paragraph'}>{b.type==='note'&&<b>Важно · </b>}{b.text}</p>)}<p>{preview.contacts}</p><button onClick={()=>setPreview(null)}>Вернуться в редактор</button></>}
    <form style={{display:preview?'none':undefined}} onSubmit={submit}>
      <label>Название<input name="title" defaultValue={original?.title} aria-invalid={!!fields.title}/>{fields.title}</label>
      <label>Категория<select name="category_id" defaultValue={original?.category_id||''} aria-invalid={!!fields.category_id}><option value="">Выберите тему</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>{fields.category_id}</label>
      <label>Теги через запятую<input name="tags" defaultValue={original?.tags?.join(', ')} aria-invalid={!!fields.tags}/>{fields.tags}</label>
      <label>Контакты автора<input name="contacts" defaultValue={original?.contacts} aria-invalid={!!fields.contacts}/>{fields.contacts}</label>
      <label>Обложка<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={e=>upload(e.target.files?.[0])} aria-invalid={!!fields.cover}/>{fields.cover}</label>
      {cover&&<><img className="cover" src={cover} alt="Обложка"/><button type="button" onClick={()=>setCover('')}>Убрать обложку</button></>}
      <h2>Содержание</h2>{fields.blocks&&<p role="alert">{fields.blocks}</p>}
      {blocks.map((b,i)=><div className="block" key={i}><label>{i+1}. {b.type==='note'?'Важное примечание':'Абзац'}<textarea value={b.text} aria-invalid={!!fields.blocks&&!b.text.trim()} onChange={e=>setBlocks(blocks.map((v,j)=>j===i?{...v,text:e.target.value}:v))}/></label>
        <div className="actions"><button type="button" disabled={!i} onClick={()=>move(i,-1)}>Выше</button><button type="button" disabled={i===blocks.length-1} onClick={()=>move(i,1)}>Ниже</button><button type="button" onClick={()=>setBlocks(blocks.filter((_,j)=>j!==i))}>Удалить блок</button></div></div>)}
      <div className="actions">{(['paragraph','note'] as const).map(type=><button type="button" key={type} onClick={()=>setBlocks([...blocks,{type,text:'',position:blocks.length}])}>+ {type==='note'?'Примечание':'Абзац'}</button>)}</div>
      {error&&<p role="alert">{error}</p>}<div className="actions"><button disabled={busy} value="preview">Предпросмотр</button><button disabled={busy} value="save">Сохранить</button>{status==='draft'&&<button disabled={busy} className="primary" value="publish">Опубликовать</button>}</div>
    </form></section>
}
