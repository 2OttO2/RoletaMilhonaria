import { useState } from 'react'
import heroImg from './assets/hero.png'
import reactLogo from './assets/react.svg'
import viteLogo from './assets/vite.svg'
import './App.css'

function App() {
  const [numbers, setNumbers] = useState([])

  function generateNumbers() {
    const available = Array.from({ length: 25 }, (_, i) => i + 1)

    // Embaralha os números
    for (let i = available.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[available[i], available[j]] = [available[j], available[i]]
    }

    setNumbers(available.slice(0, 15).sort((a, b) => a - b))
  }

  return (
    <main>
      <h1>Gerador de números</h1>

      <button onClick={generateNumbers}>
        Gerar números
      </button>

      <div className="numbers">
        {numbers.map((number) => (
          <span key={number}>{number}</span>
        ))}
      </div>
    </main>
  )
}

export default App
