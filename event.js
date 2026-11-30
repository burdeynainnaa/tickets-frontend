const urlParams = new URLSearchParams(window.location.search);
const eventId = urlParams.get('id');

const API_URL = `http://127.0.0.1:8000/api/events/${eventId}`;
const SEATS_API_URL = `http://127.0.0.1:8000/api/events/${eventId}/seats/`;
const SVG_NS = 'http://www.w3.org/2000/svg';

let currentEvent = null;
let selectedSeats = [];

const CATEGORY_LABELS = {
    standard: 'Стандарт',
    vip: 'VIP (+30%)',
    wheelchair: 'Інклюзивне'
};

async function fetchEventDetail() {
    const loadingEl = document.getElementById('event-loading');
    const errorEl = document.getElementById('event-error');

    if (!eventId) {
        loadingEl.classList.add('hidden');
        errorEl.textContent = 'Подію не знайдено в параметрах запиту.';
        errorEl.classList.remove('hidden');
        return;
    }

    try {
        const response = await fetch(API_URL);
        if (!response.ok) throw new Error('Помилка завантаження даних події');

        const event = await response.json();
        currentEvent = event;
        renderEventDetail(event);

        if (event.hall) {
            await loadHallSeats();
        }
    } catch (error) {
        console.error('Помилка:', error);
        loadingEl.classList.add('hidden');
        errorEl.textContent = 'Не вдалося завантажити деталі події з сервера.';
        errorEl.classList.remove('hidden');
    }
}

function renderEventDetail(event) {
    const formattedPrice = parseFloat(event.price).toString();
    const eventDate = new Date(event.date);
    const formattedDate = eventDate.toLocaleString('uk-UA', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });

    const categoryName = event.category?.name || event.category || 'Не вказано';
    const artistName = event.artist?.name || event.artist || 'Не вказано';
    const venueName = event.venue?.name || event.venue || 'Не вказано';
    const venueCity = event.venue?.city ? `, м. ${event.venue.city}` : '';

    document.getElementById('event-title').textContent = event.title;
    document.getElementById('event-description').textContent = event.description || '';
    document.getElementById('event-date').textContent = formattedDate;
    document.getElementById('event-price').textContent = `${formattedPrice} грн`;
    document.getElementById('event-category').textContent = categoryName;
    document.getElementById('event-artist').textContent = artistName;
    document.getElementById('event-venue').textContent = `${venueName}${venueCity}`;

    document.getElementById('event-loading').classList.add('hidden');
    document.getElementById('event-content').classList.remove('hidden');

    if (event.hall) {
        document.getElementById('hall-section').classList.remove('hidden');
        document.getElementById('hall-buttons').classList.remove('hidden');
        document.getElementById('add-seats-btn').addEventListener('click', addSelectedSeatsToCart);
    } else {
        document.getElementById('ticket-buttons').classList.remove('hidden');
        document.getElementById('add-to-cart-btn').addEventListener('click', () => addToCart(event.id));
    }
}

async function loadHallSeats() {
    const hallLoading = document.getElementById('hall-loading');
    const hallError = document.getElementById('hall-error');
    const hallSvg = document.getElementById('hall-svg');
    const hallTitle = document.getElementById('hall-title');

    hallLoading.classList.remove('hidden');
    hallError.classList.add('hidden');
    hallSvg.classList.add('hidden');

    try {
        const response = await fetch(SEATS_API_URL);
        if (!response.ok) throw new Error('Помилка завантаження місць');

        const hallData = await response.json();
        hallTitle.textContent = `🎭 Схема залу: ${hallData.name}`;
        renderHallSvg(hallData);
    } catch (error) {
        console.error('Помилка:', error);
        hallLoading.classList.add('hidden');
        hallError.textContent = 'Не вдалося завантажити схему залу.';
        hallError.classList.remove('hidden');
    }
}

function renderHallSvg(hallData) {
    const hallLoading = document.getElementById('hall-loading');
    const hallError = document.getElementById('hall-error');
    const svg = document.getElementById('hall-svg');
    const hoverInfo = document.getElementById('seat-hover-info');

    hallLoading.classList.add('hidden');

    if (!hallData.seats || hallData.seats.length === 0) {
        hallError.textContent = 'У цій залі ще не додано місць.';
        hallError.classList.remove('hidden');
        return;
    }

    const width = hallData.width || 800;
    const height = hallData.height || 520;
    const stageLabel = hallData.stage_label || 'СЦЕНА';
    const stageWidth = Math.min(420, width - 80);
    const stageX = (width - stageWidth) / 2;

    svg.textContent = '';
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);

    const stageRect = document.createElementNS(SVG_NS, 'rect');
    stageRect.setAttribute('x', stageX);
    stageRect.setAttribute('y', 14);
    stageRect.setAttribute('width', stageWidth);
    stageRect.setAttribute('height', 34);
    stageRect.setAttribute('rx', 8);
    stageRect.setAttribute('class', 'hall-stage-rect');
    svg.appendChild(stageRect);

    const stageText = document.createElementNS(SVG_NS, 'text');
    stageText.setAttribute('x', width / 2);
    stageText.setAttribute('y', 36);
    stageText.setAttribute('text-anchor', 'middle');
    stageText.setAttribute('class', 'hall-stage-text');
    stageText.textContent = stageLabel;
    svg.appendChild(stageText);

    hallData.seats.forEach(seat => {
        const isSelected = selectedSeats.some(s => s.id === seat.id);
        const stateClass = !seat.is_available
            ? 'occupied'
            : (isSelected ? 'selected' : seat.category);

        const group = document.createElementNS(SVG_NS, 'g');
        group.setAttribute('class', `seat-node ${stateClass}`);
        group.dataset.seatId = seat.id;

        const rect = document.createElementNS(SVG_NS, 'rect');
        rect.setAttribute('x', seat.x - 14);
        rect.setAttribute('y', seat.y - 14);
        rect.setAttribute('width', 28);
        rect.setAttribute('height', 28);
        rect.setAttribute('rx', 6);
        group.appendChild(rect);

        const text = document.createElementNS(SVG_NS, 'text');
        text.setAttribute('x', seat.x);
        text.setAttribute('y', seat.y + 4);
        text.setAttribute('text-anchor', 'middle');
        text.textContent = seat.number;
        group.appendChild(text);

        group.addEventListener('mouseenter', () => {
            const sectorText = seat.sector ? `${seat.sector} • ` : '';
            const catText = CATEGORY_LABELS[seat.category] || seat.category;
            const statusText = seat.is_available ? 'Вільно' : 'Зайнято / Заброньовано';
            hoverInfo.textContent = `${sectorText}Ряд ${seat.row}, Місце ${seat.number} • ${catText} • ${parseFloat(seat.price)} грн (${statusText})`;
        });

        group.addEventListener('mouseleave', () => {
            hoverInfo.textContent = 'Наведіть на місце або натисніть, щоб обрати';
        });

        if (seat.is_available) {
            group.addEventListener('click', () => toggleSeatSelection(seat, group));
        }

        svg.appendChild(group);
    });

    svg.classList.remove('hidden');
    updateSelectedSeatsUI();
}

function toggleSeatSelection(seat, groupElement) {
    const existingIndex = selectedSeats.findIndex(s => s.id === seat.id);

    if (existingIndex !== -1) {
        selectedSeats.splice(existingIndex, 1);
        groupElement.setAttribute('class', `seat-node ${seat.category}`);
    } else {
        selectedSeats.push(seat);
        groupElement.setAttribute('class', 'seat-node selected');
    }

    updateSelectedSeatsUI();
}

function updateSelectedSeatsUI() {
    const panel = document.getElementById('selected-seats-panel');
    const listEl = document.getElementById('selected-seats-list');
    const totalEl = document.getElementById('selected-seats-total-price');
    const addBtn = document.getElementById('add-seats-btn');
    const chipTemplate = document.getElementById('selected-seat-chip-template');

    if (!panel || !addBtn) return;

    if (selectedSeats.length === 0) {
        panel.classList.add('hidden');
        addBtn.disabled = true;
        addBtn.textContent = 'Оберіть місце на схемі';
        return;
    }

    panel.classList.remove('hidden');
    listEl.textContent = '';

    let total = 0;

    selectedSeats.forEach(seat => {
        const price = parseFloat(seat.price);
        total = Number((total + price).toFixed(2));

        const sectorPrefix = seat.sector ? `${seat.sector}, ` : '';
        const fragment = chipTemplate.content.cloneNode(true);
        fragment.querySelector('.chip-label').textContent =
            `${sectorPrefix}Ряд ${seat.row}, Місце ${seat.number} (${price} грн)`;

        fragment.querySelector('.chip-remove-btn').addEventListener('click', () => {
            selectedSeats = selectedSeats.filter(s => s.id !== seat.id);
            const node = document.querySelector(`.seat-node[data-seat-id="${seat.id}"]`);
            if (node) {
                node.setAttribute('class', `seat-node ${seat.category}`);
            }
            updateSelectedSeatsUI();
        });

        listEl.appendChild(fragment);
    });

    totalEl.textContent = `${total} грн`;
    addBtn.disabled = false;
    addBtn.textContent = `Додати в кошик (${selectedSeats.length})`;
}

async function addSelectedSeatsToCart() {
    const accessToken = localStorage.getItem('access_token');
    if (!accessToken) {
        const currentUrl = encodeURIComponent(window.location.pathname + window.location.search);
        window.location.href = `login.html?next=${currentUrl}`;
        return;
    }

    if (selectedSeats.length === 0) return;

    const btn = document.getElementById('add-seats-btn');
    const msgDiv = document.getElementById('cart-msg');
    const msgText = document.getElementById('cart-msg-text');
    const msgLink = document.getElementById('cart-msg-link');

    btn.disabled = true;
    btn.textContent = 'Бронюємо місця...';
    msgDiv.classList.add('hidden');
    msgLink.classList.add('hidden');

    let addedCount = 0;
    let errorMessage = '';

    for (const seat of selectedSeats) {
        try {
            const response = await apiFetch('http://127.0.0.1:8000/api/cart/', {
                method: 'POST',
                body: JSON.stringify({ event_id: currentEvent.id, seat_id: seat.id }),
            });

            const data = await response.json();

            if (response.status === 201) {
                addedCount += 1;
            } else {
                errorMessage = data.seat_id?.[0] || data.event_id?.[0] || `Не вдалося забронювати Ряд ${seat.row}, Місце ${seat.number}`;
                break;
            }
        } catch (error) {
            console.error('Помилка:', error);
            errorMessage = 'Не вдалося з\'єднатися з сервером.';
            break;
        }
    }

    selectedSeats = [];
    await loadHallSeats();

    if (errorMessage && addedCount === 0) {
        msgDiv.className = 'global-error';
        msgText.textContent = errorMessage;
    } else if (errorMessage && addedCount > 0) {
        msgDiv.className = 'global-error';
        msgText.textContent = `Додано місць: ${addedCount}. Помилка: ${errorMessage}. `;
        msgLink.classList.remove('hidden');
    } else {
        msgDiv.className = 'global-success';
        msgText.textContent = `Місця (${addedCount}) заброньовано на 15 хвилин і додано в кошик! `;
        msgLink.classList.remove('hidden');
    }
}

async function addToCart(eventId) {
    const accessToken = localStorage.getItem('access_token');
    if (!accessToken) {
        const currentUrl = encodeURIComponent(window.location.pathname + window.location.search);
        window.location.href = `login.html?next=${currentUrl}`;
        return;
    }

    const amountInput = document.getElementById('ticket-amount');
    const parsedAmount = parseInt(amountInput.value, 10);
    const amount = Number.isNaN(parsedAmount) ? 1 : parsedAmount;
    const btn = document.getElementById('add-to-cart-btn');
    const msgDiv = document.getElementById('cart-msg');
    const msgText = document.getElementById('cart-msg-text');
    const msgLink = document.getElementById('cart-msg-link');

    if (amount < 1 || amount > 999) {
        msgDiv.className = 'global-error';
        msgText.textContent = 'Кількість квитків має бути від 1 до 999.';
        msgLink.classList.add('hidden');
        return;
    }

    btn.disabled = true;
    btn.textContent = 'Додаємо...';
    msgDiv.classList.add('hidden');
    msgLink.classList.add('hidden');

    try {
        const response = await apiFetch('http://127.0.0.1:8000/api/cart/', {
            method: 'POST',
            body: JSON.stringify({ event_id: eventId, amount: amount }),
        });

        const data = await response.json();

        if (response.status === 201) {
            msgDiv.className = 'global-success';
            msgText.textContent = 'Квитки додано в кошик! ';
            msgLink.classList.remove('hidden');
        } else {
            msgDiv.className = 'global-error';
            msgText.textContent = data.event_id?.[0] || data.amount?.[0] || 'Помилка додавання в кошик';
        }
    } catch (error) {
        console.error('Помилка:', error);
        msgDiv.className = 'global-error';
        msgText.textContent = 'Не вдалося з\'єднатися з сервером.';
    } finally {
        btn.disabled = false;
        btn.textContent = 'Додати в кошик';
    }
}

fetchEventDetail();