import React, { useEffect, useRef, useState } from 'react'
import { estimateEntropy, generatePassword } from './security/password.js'

const initialSets = { lowercase: true, uppercase: true, numbers: true, symbols: true }
const setLabels = {
  lowercase: '영문 소문자',
  uppercase: '영문 대문자',
  numbers: '숫자',
  symbols: '기호',
}

function strengthFromBits(bits) {
  if (bits >= 100) return ['높음', 'strong']
  if (bits >= 70) return ['보통', 'medium']
  return ['낮음', 'weak']
}

export default function App() {
  const [password, setPassword] = useState('')
  const [length, setLength] = useState(20)
  const [sets, setSets] = useState(initialSets)
  const [visible, setVisible] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)
  const [breachResult, setBreachResult] = useState(null)
  const requestId = useRef(0)
  const controller = useRef(null)
  const entropy = estimateEntropy(password.length, sets)
  const [strengthLabel, strengthClass] = strengthFromBits(entropy)

  useEffect(() => () => controller.current?.abort(), [])

  function updatePassword(value) {
    controller.current?.abort()
    requestId.current += 1
    setPassword(value)
    setNotice('')
    setError('')
    setBreachResult(null)
  }

  function handleGenerate() {
    setError('')
    setNotice('')
    setBreachResult(null)
    try {
      const generated = generatePassword(length, sets)
      updatePassword(generated)
      setVisible(true)
      setNotice('새 비밀번호를 브라우저 안에서 생성했습니다.')
    } catch (generationError) {
      setError(generationError.message)
    }
  }

  function toggleSet(name) {
    setSets((current) => ({ ...current, [name]: !current[name] }))
    setBreachResult(null)
    setNotice('')
  }

  async function handleBreachCheck() {
    const currentRequestId = requestId.current + 1
    requestId.current = currentRequestId
    controller.current?.abort()
    const abortController = new AbortController()
    controller.current = abortController
    setError('')
    setNotice('')
    setBreachResult(null)
    if (!password) {
      setError('유출 여부를 확인할 비밀번호를 입력하거나 생성해 주세요.')
      return
    }
    if (!globalThis.crypto?.subtle) {
      setError('Web Crypto API를 사용할 수 없습니다. HTTPS 또는 localhost에서 열어 주세요.')
      return
    }

    setChecking(true)
    try {
      const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(password))
      const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('').toUpperCase()
      const prefix = hash.slice(0, 5)
      const suffix = hash.slice(5)
      const response = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
        headers: { 'Add-Padding': 'true' },
        cache: 'no-store',
        signal: abortController.signal,
      })
      if (!response.ok) throw new Error(`유출 확인 서비스가 응답하지 않습니다. (${response.status})`)
      const body = await response.text()
      const match = body.split(/\r?\n/).find((line) => line.split(':', 1)[0]?.toUpperCase() === suffix)
      const count = match ? Number(match.slice(match.indexOf(':') + 1)) : 0
      if (requestId.current === currentRequestId) {
        setBreachResult({ found: count > 0, count })
      }
    } catch (requestError) {
      if (requestError.name !== 'AbortError' && requestId.current === currentRequestId) {
        setError(requestError.message)
      }
    } finally {
      if (requestId.current === currentRequestId) setChecking(false)
    }
  }

  async function copyPassword() {
    try {
      await navigator.clipboard.writeText(password)
      setNotice('비밀번호를 클립보드에 복사했습니다.')
      setError('')
    } catch {
      setError('클립보드에 복사하지 못했습니다. HTTPS 환경인지 확인하거나 직접 선택해 주세요.')
    }
  }

  return (
    <main className="password-page">
      <header className="topbar"><a className="brand" href="#top"><span className="brand-mark" aria-hidden="true">jh</span> password lab</a><span className="privacy-chip"><span aria-hidden="true">●</span> 로컬 우선</span></header>
      <section className="intro" id="top"><p className="eyebrow">A SMALL TOOL FOR BETTER SECURITY</p><h1>비밀번호를 만들고,<br /><span>노출 여부를 확인해요.</span></h1><p>브라우저에서 안전하게 생성하고, 유출 확인은 필요한 최소 정보만 사용합니다.</p></section>
      <div className="privacy-note"><strong>개인정보 안내</strong><p>비밀번호는 저장·기록하지 않습니다. 유출 확인 버튼을 누르면 SHA-1 해시 앞 5자리만 HIBP 서비스로 전송됩니다. 비밀번호 원문이나 전체 해시는 전송되지 않습니다.</p></div>
      {error && <p className="feedback error" role="alert">{error}</p>}
      {notice && <p className="feedback success" role="status">{notice}</p>}

      <section className="tool-card generator-card" aria-labelledby="generator-title">
        <div className="section-heading"><span className="step-icon" aria-hidden="true">01</span><div><p className="eyebrow">PASSWORD GENERATOR</p><h2 id="generator-title">안전한 비밀번호 만들기</h2></div></div>
        <div className="length-row"><label htmlFor="password-length">길이 <strong>{length}자</strong></label><input id="password-length" type="range" min="8" max="64" value={length} onChange={(event) => setLength(Number(event.target.value))} /><div className="range-ends"><span>8자</span><span>64자</span></div></div>
        <fieldset className="character-sets"><legend>포함할 문자</legend>{Object.entries(setLabels).map(([name, label]) => <label className="check-option" key={name}><input type="checkbox" checked={sets[name]} onChange={() => toggleSet(name)} /><span>{label}</span></label>)}</fieldset>
        <button className="primary-button generate-button" type="button" onClick={handleGenerate}>✦ 비밀번호 생성</button>
        <div className="password-result">
          <label className="sr-only" htmlFor="password-output">생성 또는 입력한 비밀번호</label>
          <input id="password-output" type={visible ? 'text' : 'password'} value={password} onChange={(event) => updatePassword(event.target.value)} placeholder="생성된 비밀번호가 여기에 표시됩니다" autoComplete="new-password" spellCheck="false" />
          <button type="button" className="icon-button" onClick={() => setVisible((current) => !current)} aria-label={visible ? '비밀번호 숨기기' : '비밀번호 보기'} disabled={!password}>{visible ? '숨기기' : '보기'}</button>
          <button type="button" className="icon-button" onClick={copyPassword} disabled={!password}>복사</button>
        </div>
        <div className="strength-row"><span>문자 구성 기준 강도 추정</span><strong className={`strength ${strengthClass}`}>{password ? strengthLabel : '—'}</strong></div>
        <div className={`strength-meter ${strengthClass}`} role="meter" aria-label={`추정 강도 ${password ? strengthLabel : '없음'}`} aria-valuemin="0" aria-valuemax="100" aria-valuenow={password ? Math.min(entropy, 100) : 0}><span /></div>
        <p className="helper-text">추정 엔트로피 {password ? `${entropy} bits` : '—'} · 입력 패턴이나 재사용 여부는 계산에 포함되지 않는 참고치입니다.</p>
      </section>

      <section className="tool-card breach-card" aria-labelledby="breach-title">
        <div className="section-heading"><span className="step-icon violet" aria-hidden="true">02</span><div><p className="eyebrow">BREACH CHECK</p><h2 id="breach-title">유출된 적 있는지 확인</h2></div></div>
        <p className="breach-explainer">Have I Been Pwned의 k-익명성 API를 사용합니다. 같은 해시 접두사를 가진 결과 목록만 내려받아 브라우저에서 나머지를 비교합니다.</p>
        <button className="secondary-button" type="button" onClick={handleBreachCheck} disabled={!password || checking}>{checking ? '안전하게 확인 중…' : '유출 여부 확인'}</button>
        {breachResult && <div className={`breach-result ${breachResult.found ? 'found' : 'not-found'}`} role="status">
          <strong>{breachResult.found ? '유출 기록을 찾았습니다.' : '유출 목록에서 찾지 못했습니다.'}</strong>
          <span>{breachResult.found ? `${breachResult.count.toLocaleString('ko-KR')}회 등장` : '이 결과가 안전을 보장하지는 않습니다.'}</span>
        </div>}
        <p className="helper-text">유출 기록이 없다는 결과는 해당 데이터베이스에서 찾지 못했다는 뜻이며, 비밀번호의 안전을 보장하지 않습니다.</p>
      </section>
      <footer>비밀번호를 다른 사이트에서 재사용하지 말고, 가능하면 패스키와 비밀번호 관리자를 사용하세요.</footer>
    </main>
  )
}
