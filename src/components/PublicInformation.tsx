import { useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'

const privacyGuarantees = [
  {
    title: 'Sem envio para servidores',
    detail: 'O processamento acontece inteiramente no seu navegador.',
  },
  {
    title: 'Sem conta nem armazenamento',
    detail: 'A imagem fica apenas na memória temporária durante a edição.',
  },
  {
    title: 'Controle manual e transparente',
    detail: 'Você escolhe cada tarja e revisa o resultado antes de exportar.',
  },
]

const questions = [
  {
    question: 'Minhas imagens são enviadas ou salvas em algum lugar?',
    answer: 'Não. No Tampei, a edição acontece diretamente no seu navegador, na memória temporária da aba — sem upload, conta ou banco de dados. Ao copiar ou baixar, as tarjas são incorporadas aos pixels de um novo PNG, sem metadados EXIF do arquivo original. A hospedagem entrega apenas os arquivos da ferramenta, sem receber o screenshot editado.',
  },
  {
    question: 'A ferramenta identifica informações sensíveis automaticamente?',
    answer: 'Não. Você escolhe manualmente quais partes da imagem deseja ocultar. Antes de compartilhar, revise o resultado para conferir se nenhuma informação ficou exposta.',
  },
  {
    question: 'Como ampliar, desfazer ou remover uma ocultação?',
    answer: "Use os botões de zoom (+ e -) ou Ctrl+scroll para aproximar sem alterar a resolução original. Para navegar pela imagem ampliada, ative 'Mover imagem' (ou segure Espaço no computador) e basta desativar para voltar a selecionar; use 'Imagem inteira' para recuperar o enquadramento completo. Você pode desfazer ou refazer (Ctrl+Z / Ctrl+Y) a qualquer momento, ou clicar em uma tarja e pressionar 'Remover ocultação' (ou Delete).",
  },
  {
    question: 'Onde encontro a imagem depois de baixar?',
    answer: 'O destino do arquivo é definido pelo seu navegador e dispositivo. No computador ou Android, o PNG é salvo na pasta de downloads configurada. No Safari do iPhone, procure na lista de downloads do navegador ou no app Arquivos (na pasta Downloads) — ele não é adicionado automaticamente ao aplicativo Fotos.',
  },
]

export function PublicInformation() {
  const [openQuestion, setOpenQuestion] = useState<number | null>(0)

  return (
    <div className="public-information">
      <section id="como-funciona" className="public-section public-section--how" aria-labelledby="how-title">
        <div className="how-layout">
          <div className="how-copy">
            <div className="section-kicker">
              <span className="section-kicker__num" aria-hidden="true">01</span>
              <h2 id="how-title" className="how-eyebrow">Como funciona</h2>
            </div>
            <h3 className="how-lead">Você escolhe o que fica visível.</h3>
            <p className="how-description">
              Adicione a imagem, selecione o que deseja ocultar e confirme. Revise o resultado antes de compartilhar.
            </p>
            <p className="how-flow">
              <span className="how-flow__step">Adicione.</span>{' '}
              <span className="how-flow__step">Oculte.</span>{' '}
              <span className="how-flow__step">Compartilhe.</span>
            </p>
          </div>

          <figure className="how-demo">
            <div className="how-comparison">
              <div className="how-example">
                <p className="how-example__label">
                  <span>Antes</span>
                  <small>Imagem original</small>
                </p>
                <img
                  className="how-example__capture"
                  src="/demo-original.png"
                  alt="Conversa fictícia de atendimento com e-mail e telefone visíveis."
                  width={400}
                  height={440}
                  loading="lazy"
                />
              </div>
              <div className="how-example">
                <p className="how-example__label">
                  <span>Depois</span>
                  <small>No Tampei</small>
                </p>
                <img
                  className="how-example__capture"
                  src="/demo-protected.png"
                  alt="A mesma conversa, com tarjas pretas sobre o e-mail e o telefone."
                  width={400}
                  height={440}
                  loading="lazy"
                />
              </div>
            </div>
            <figcaption className="how-demo__caption">
              Conversa fictícia. Ocultações manuais no Tampei.
            </figcaption>
          </figure>
        </div>
      </section>

      <section id="privacidade" className="public-section public-section--privacy" aria-labelledby="privacy-title">
        <div className="privacy-layout">
          <div className="privacy-layout__lead">
            <p className="section-kicker section-kicker--muted" aria-hidden="true">
              <span className="section-kicker__num">02</span>
              <span>Privacidade</span>
            </p>
            <h2 id="privacy-title">Privacidade no navegador</h2>
            <div className="public-prose">
              <p>Seu screenshot é editado localmente no navegador e exportado em um novo PNG com as tarjas fundidas nos pixels — sem metadados EXIF do arquivo original.</p>
              <p>A hospedagem entrega apenas os arquivos da interface e pode registrar dados técnicos de navegação, sem receber a imagem editada.</p>
            </div>
          </div>

          <ul className="privacy-points" aria-label="Garantias de privacidade">
            {privacyGuarantees.map(({ title, detail }) => (
              <li className="privacy-points__item" key={title}>
                <span className="privacy-points__icon" aria-hidden="true">
                  <Check size={14} strokeWidth={2.4} />
                </span>
                <div>
                  <strong className="privacy-points__title">{title}</strong>
                  <p className="privacy-points__detail">{detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="public-section public-section--faq" aria-labelledby="faq-title">
        <div className="faq-container">
          <p className="section-kicker section-kicker--center" aria-hidden="true">
            <span className="section-kicker__num">03</span>
            <span>Dúvidas</span>
          </p>
          <h2 id="faq-title">Perguntas frequentes</h2>
          <div className="faq">
            {questions.map(({ question, answer }, index) => {
              const isOpen = openQuestion === index
              return (
                <div className="faq__item" key={question}>
                  <h3>
                    <button
                      type="button"
                      id={`faq-question-${index}`}
                      className="faq__question"
                      aria-expanded={isOpen}
                      aria-controls={`faq-answer-${index}`}
                      onClick={() => setOpenQuestion(isOpen ? null : index)}
                    >
                      {question}
                      <ChevronDown size={18} aria-hidden="true" />
                    </button>
                  </h3>
                  <div id={`faq-answer-${index}`} className="faq__answer" hidden={!isOpen}>
                    <p>{answer}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>
    </div>
  )
}
