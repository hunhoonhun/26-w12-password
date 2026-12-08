const CHARACTER_SETS = {
  lowercase: 'abcdefghijklmnopqrstuvwxyz',
  uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  numbers: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.?',
}

function secureRandomIndex(max) {
  if (!Number.isInteger(max) || max < 1 || max > 0x100000000) {
    throw new Error('임의 선택 범위가 올바르지 않습니다.')
  }
  const ceiling = 0x100000000 - (0x100000000 % max)
  const values = new Uint32Array(1)
  do {
    crypto.getRandomValues(values)
  } while (values[0] >= ceiling)
  return values[0] % max
}

export function generatePassword(length, enabledSets) {
  if (!globalThis.crypto?.getRandomValues) {
    throw new Error('안전한 난수 생성 기능을 사용할 수 없는 브라우저입니다.')
  }
  const selectedSets = Object.keys(CHARACTER_SETS)
    .filter((name) => enabledSets[name])
    .map((name) => CHARACTER_SETS[name])
  if (selectedSets.length === 0) throw new Error('문자 종류를 하나 이상 선택해 주세요.')
  if (!Number.isInteger(length) || length < 8 || length > 128) {
    throw new Error('길이는 8자에서 128자 사이로 설정해 주세요.')
  }
  if (length < selectedSets.length) {
    throw new Error('선택한 문자 종류를 모두 포함하려면 길이를 더 늘려 주세요.')
  }

  const pool = selectedSets.join('')
  const characters = selectedSets.map((set) => set[secureRandomIndex(set.length)])
  while (characters.length < length) characters.push(pool[secureRandomIndex(pool.length)])
  for (let index = characters.length - 1; index > 0; index -= 1) {
    const swapIndex = secureRandomIndex(index + 1)
    ;[characters[index], characters[swapIndex]] = [characters[swapIndex], characters[index]]
  }
  return characters.join('')
}

export function estimateEntropy(length, enabledSets) {
  const poolSize = Object.keys(CHARACTER_SETS)
    .filter((name) => enabledSets[name])
    .reduce((size, name) => size + CHARACTER_SETS[name].length, 0)
  if (!poolSize || !length) return 0
  return Math.floor(length * Math.log2(poolSize))
}
