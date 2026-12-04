import {useState,type FormEvent} from 'react'
import {api,ApiError,type User} from './api'
export default function Auth({onLogin}:{onLogin:(u:User)=>void}){
  const [register,setRegister]=useState(false),[error,setError]=useState(''),[fields,setFields]=useState<Record<string,string>>({}),[busy,setBusy]=useState(false)
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();const body=Object.fromEntries(new FormData(e.currentTarget)) as Record<string,string>
    setBusy(true);setError('');setFields({})
    try{
      if(register) await api('/auth/register','POST',{...body,username:body.username.trim(),email:body.email.trim()})
      onLogin(await api<User>('/auth/login','POST',{login:(register?body.email:body.login).trim(),password:body.password}))
    }catch(err){setError((err as Error).message);if(err instanceof ApiError)setFields(err.fields)}
    finally{setBusy(false)}
  }
  return <section className="auth panel"><div className="wave"><strong>FEFU <i>guides</i></strong></div><div className="pad"><h1>{register?'Регистрация':'Вход в аккаунт'}</h1><form onSubmit={submit}>
    {(register?[['username','Ник'],['email','Почта']]:[['login','Ник или почта']]).concat([['password','Пароль']]).map(([key,label])=><label key={key}>{label}<input required name={key} aria-invalid={!!fields[key]} type={key==='email'||key==='password'?key:'text'}/>{fields[key]}</label>)}
    {error&&<p role="alert">{error}</p>}<button disabled={busy} className="primary">{register?'Зарегистрироваться':'Войти'}</button></form>
    <button className="link" onClick={()=>{setRegister(!register);setError('');setFields({})}}>{register?'Уже есть аккаунт? Войти':'Создать аккаунт'}</button></div></section>
}
