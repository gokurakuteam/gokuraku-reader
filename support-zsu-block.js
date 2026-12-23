class SupportZSUBlock extends HTMLElement {
    constructor() {
        super();
        this.attachShadow({ mode: 'open' });
        this.currentSlide = 0;
        this.slidesData = [
            {
                title: "Повернись живим",
                desc: "Фонд компетентної допомоги армії. Кожен твій внесок наближає нашу перемогу.",
                url: "https://savelife.in.ua/",
                image: "images/savelife_bg.webp"
            },
            {
                title: "Фонд Притули",
                desc: "Забезпечення військових всім необхідним: від дронів до бронетехніки.",
                url: "https://prytulafoundation.org/",
                image: "images/prytula_bg.webp"
            },
            {
                title: "United24",
                desc: "Глобальна ініціатива на підтримку України, започаткована Президентом.",
                url: "https://u24.gov.ua/",
                image: "images/u24_bg.webp"
            }
        ];
    }

    connectedCallback() {
        this.currentSlide = 0;
        this.render();
        this.setupSlider();
    }

    disconnectedCallback() {
        clearInterval(this.autoSlideInterval);
    }

    render() {
        this.shadowRoot.innerHTML = `
            <style>
                :host {
                    display: block;
                    width: 100%;
                    margin: 0 auto 3rem;
                    font-family: var(--site-font);
                }

                * { box-sizing: border-box; }

                .carousel-wrapper {
                    --inset: clamp(20px, 3vw, 40px);
                    position: relative;
                    overflow: hidden;
                    border-radius: var(--radius-l);
                    background: var(--card-background);
                    color: var(--text-light);
                }

                .slides-container { display: grid; }
                .slide {
                    grid-area: 1 / 1;
                    position: relative;
                    display: flex;
                    align-items: center;
                    min-height: 320px;
                    opacity: 0;
                    transition: opacity .45s ease;
                }
                .slide.active { opacity: 1; z-index: 1; }

                .slide-bg {
                    position: absolute;
                    inset: 0 0 0 30%;
                    background: center / cover no-repeat;
                }
                .slide-bg::after {
                    content: "";
                    position: absolute;
                    inset: 0;
                    background: linear-gradient(90deg, var(--card-background),
                        color-mix(in srgb, var(--card-background) 90%, transparent) 28%,
                        transparent 78%);
                }

                .slide-content {
                    position: relative;
                    width: min(54%, 600px);
                    padding: var(--inset);
                }
                h2 {
                    margin: 0;
                    font-size: clamp(1.8rem, 3.2vw, 2.75rem);
                    font-weight: 800;
                    letter-spacing: -.025em;
                    line-height: 1.2;
                    overflow-wrap: anywhere;
                }
                p {
                    margin: 12px 0 24px;
                    line-height: 1.55;
                    color: var(--secondary-text);
                }

                button, .button-support {
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    border: 0;
                    padding: 0;
                    border-radius: var(--radius-full);
                    cursor: pointer;
                    transition: filter .2s;
                }
                .button-support {
                    gap: 10px;
                    min-height: 46px;
                    padding: 0 22px;
                    background: var(--accent-color);
                    color: var(--on-accent-color);
                    text-decoration: none;
                    font-size: .95rem;
                    font-weight: 700;
                }
                button:hover, .button-support:hover { filter: brightness(1.12); }
                svg { width: 22px; height: 22px; }

                .controls {
                    position: absolute;
                    right: var(--inset);
                    bottom: var(--inset);
                    z-index: 2;
                    display: flex;
                    align-items: center;
                    background: var(--control-surface);
                    box-shadow: var(--control-edge);
                    border-radius: var(--radius-full);
                }
                .nav-btn {
                    width: 44px;
                    height: 44px;
                    background: transparent;
                    color: var(--text-light);
                }
                .nav-btn:hover { background: var(--hover-state); }
                .dots { display: flex; }
                .dot { padding: 0 6px; height: 40px; background: transparent; }
                .dot::before {
                    content: "";
                    width: 8px;
                    height: 8px;
                    border-radius: inherit;
                    background: var(--border-color);
                    transition: width .25s;
                }
                .dot.active::before { width: 24px; background: var(--accent-color); }
                .dot:hover::before { background: var(--accent-color); }

                @media (max-width: 700px) {
                    .slide-bg { inset: 0 0 auto; height: 190px; }
                    .slide-bg::after {
                        background: linear-gradient(transparent 25%, var(--card-background));
                    }
                    .slide-content { width: 100%; padding: 150px var(--inset) 84px; }
                    .slide { align-items: flex-start; }
                    .controls { right: 50%; transform: translateX(50%); bottom: 20px; }
                }
                @media (prefers-reduced-motion: reduce) {
                    .slide, .dot::before { transition: none; }
                }
            </style>
            
            <div class="carousel-wrapper">
                <div class="slides-container">
                    ${this.slidesData.map((slide, index) => `
                        <div class="slide ${index === 0 ? 'active' : ''}">
                            <div class="slide-bg" style="background-image: url('${slide.image}')"></div>
                            <div class="slide-content">
                                <h2>${slide.title}</h2>
                                <p>${slide.desc}</p>
                                <a href="${slide.url}" target="_blank" rel="noopener noreferrer" class="button-support">Задонатити
                                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 18 18 6M6 6h12v12"/></svg>
                                </a>
                            </div>
                        </div>
                    `).join('')}
                </div>
                
                <div class="controls">
                    <button class="nav-btn prev" aria-label="Попередній фонд">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
                    </button>
                    <div class="dots">
                        ${this.slidesData.map((_, index) => `
                            <button aria-label="${this.slidesData[index].title}" class="dot ${index === 0 ? 'active' : ''}" data-index="${index}"></button>
                        `).join('')}
                    </div>
                    <button class="nav-btn next" aria-label="Наступний фонд">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>
                    </button>
                </div>
            </div>
        `;
    }

    setupSlider() {
        this.slides = this.shadowRoot.querySelectorAll('.slide');
        this.dots = this.shadowRoot.querySelectorAll('.dot');
        this.goToSlide(0);
        const prevBtn = this.shadowRoot.querySelector('.prev');
        const nextBtn = this.shadowRoot.querySelector('.next');
        
        this.shadowRoot.onkeydown = event => {
            if (!matchMedia('(min-width:769px) and (hover:hover) and (pointer:fine)').matches) return;
            if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                event.preventDefault();
                this.goToSlide(this.currentSlide + (event.key === 'ArrowLeft' ? -1 : 1));
            }
        };
        prevBtn.addEventListener('click', () => this.goToSlide(this.currentSlide - 1));
        nextBtn.addEventListener('click', () => this.goToSlide(this.currentSlide + 1));
        
        this.dots.forEach(dot => {
            dot.addEventListener('click', (e) => {
                this.goToSlide(parseInt(e.target.dataset.index));
            });
        });

        const wrapper = this.shadowRoot.querySelector('.carousel-wrapper');
        const updateTimer = () => {
            clearInterval(this.autoSlideInterval);
            if (!wrapper.matches(':hover, :focus-within') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
                this.autoSlideInterval = setInterval(() => this.goToSlide(this.currentSlide + 1), 6000);
            }
        };
        for (const event of ['mouseenter', 'mouseleave', 'focusin', 'focusout']) {
            wrapper.addEventListener(event, updateTimer);
        }
        updateTimer();
    }

    goToSlide(index) {
        this.currentSlide = (index + this.slidesData.length) % this.slidesData.length;
        this.slides.forEach((slide, i) => {
            const active = i === this.currentSlide;
            slide.inert = !active;
            slide.classList.toggle('active', active);
            this.dots[i].classList.toggle('active', active);
            this.dots[i].setAttribute('aria-current', String(active));
        });
    }
}

customElements.define('support-zsu-block', SupportZSUBlock);