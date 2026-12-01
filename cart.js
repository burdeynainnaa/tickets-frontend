const CART_API_URL = 'http://127.0.0.1:8000/api/cart/';
const ORDERS_API_URL = 'http://127.0.0.1:8000/api/orders/';

document.addEventListener('DOMContentLoaded', () => {
    const accessToken = localStorage.getItem('access_token');
    if (!accessToken) {
        window.location.href = 'login.html?next=cart.html';
        return;
    }
    const checkoutBtn = document.getElementById('checkout-btn');
    if (checkoutBtn) {
        checkoutBtn.addEventListener('click', checkoutOrder);
    }
    fetchCart();
});

function getSeatCategorySuffix(category) {
    if (category === 'vip') return ' (VIP)';
    if (category === 'wheelchair') return ' (Інклюзивне)';
    return '';
}

async function fetchCart() {
    const container = document.getElementById('cart-container');
    const summaryDiv = document.getElementById('cart-summary');
    const errorDiv = document.getElementById('cart-error');

    try {
        const response = await apiFetch(CART_API_URL, { method: 'GET' });

        if (!response.ok) {
            throw new Error(`Помилка завантаження кошика (статус ${response.status})`);
        }

        const items = await response.json();
        renderCart(items);
    } catch (error) {
        console.error('Помилка:', error);
        container.textContent = '';
        summaryDiv.classList.add('hidden');
        errorDiv.textContent = 'Не вдалося завантажити кошик. Спробуйте оновити сторінку.';
        errorDiv.classList.remove('hidden');
    }
}

function renderCart(items) {
    const container = document.getElementById('cart-container');
    const summaryDiv = document.getElementById('cart-summary');
    const totalPriceEl = document.getElementById('cart-total-price');

    container.textContent = '';

    if (items.length === 0) {
        summaryDiv.classList.add('hidden');

        const emptyText = document.createElement('p');
        emptyText.className = 'cart-empty-text';
        emptyText.textContent = 'Ваш кошик порожній.';

        const eventsLink = document.createElement('a');
        eventsLink.href = 'index.html';
        eventsLink.className = 'buy-ticket-btn card-btn-link';
        eventsLink.textContent = 'Перейти до подій';

        container.appendChild(emptyText);
        container.appendChild(eventsLink);
        return;
    }

    let totalPrice = 0;

    items.forEach(item => {
        const unitPrice = item.seat
            ? parseFloat(item.seat.price)
            : parseFloat(item.event.price);
        const itemTotal = Number((unitPrice * item.amount).toFixed(2));
        totalPrice = Number((totalPrice + itemTotal).toFixed(2));

        const formattedDate = new Date(item.event.date).toLocaleString('uk-UA', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });

        const row = document.createElement('div');
        row.className = 'cart-item';

        const info = document.createElement('div');
        info.className = 'cart-item-info';

        const title = document.createElement('h3');
        const link = document.createElement('a');
        link.className = 'event-link';
        link.href = `event.html?id=${item.event.id}`;
        link.textContent = item.event.title;
        title.appendChild(link);

        const dateEl = document.createElement('p');
        dateEl.className = 'cart-item-date';
        dateEl.textContent = `📅 ${formattedDate}`;

        const detailsEl = document.createElement('p');
        detailsEl.className = 'cart-item-details';

        info.appendChild(title);
        info.appendChild(dateEl);
        info.appendChild(detailsEl);

        if (item.seat) {
            const sectorText = item.seat.sector ? `${item.seat.sector}, ` : '';
            const categoryText = getSeatCategorySuffix(item.seat.category);
            detailsEl.textContent = `💺 Місце: ${sectorText}Ряд ${item.seat.row}, Місце ${item.seat.number}${categoryText}`;

            const priceLineEl = document.createElement('p');
            priceLineEl.className = 'cart-item-price-line';
            priceLineEl.textContent = `💰 Вартість: ${itemTotal} грн (бронь діє 15 хв)`;
            info.appendChild(priceLineEl);
        } else {
            detailsEl.textContent = `🎫 Кількість: ${item.amount} × ${unitPrice} грн = ${itemTotal} грн`;
        }

        const btn = document.createElement('button');
        btn.className = 'remove-cart-btn';
        btn.textContent = 'Видалити';
        btn.addEventListener('click', () => removeCartItem(item.id, btn));

        row.appendChild(info);
        row.appendChild(btn);
        container.appendChild(row);
    });

    totalPriceEl.textContent = `${totalPrice} грн`;
    summaryDiv.classList.remove('hidden');
}

async function removeCartItem(itemId, button) {
    const errorDiv = document.getElementById('cart-error');
    const successDiv = document.getElementById('cart-success');
    const successText = document.getElementById('cart-success-text');
    const ordersLink = document.getElementById('cart-orders-link');

    errorDiv.classList.add('hidden');
    successDiv.classList.add('hidden');
    ordersLink.classList.add('hidden');
    button.disabled = true;
    button.textContent = 'Видалення...';

    try {
        const response = await apiFetch(`${CART_API_URL}${itemId}/`, {
            method: 'DELETE',
        });

        if (response.status === 204) {
            successText.textContent = 'Позицію видалено з кошика.';
            successDiv.classList.remove('hidden');
            await fetchCart();
        } else {
            throw new Error('Не вдалося видалити позицію');
        }
    } catch (error) {
        console.error('Помилка видалення:', error);
        errorDiv.textContent = 'Не вдалося видалити позицію з кошика.';
        errorDiv.classList.remove('hidden');
        button.disabled = false;
        button.textContent = 'Видалити';
    }
}

async function checkoutOrder() {
    const checkoutBtn = document.getElementById('checkout-btn');
    const errorDiv = document.getElementById('cart-error');
    const successDiv = document.getElementById('cart-success');
    const successText = document.getElementById('cart-success-text');
    const ordersLink = document.getElementById('cart-orders-link');

    errorDiv.classList.add('hidden');
    successDiv.classList.add('hidden');
    ordersLink.classList.add('hidden');
    checkoutBtn.disabled = true;
    checkoutBtn.textContent = 'Оформлення...';

    try {
        const response = await apiFetch(ORDERS_API_URL, { method: 'POST' });
        const data = await response.json();

        if (response.status === 201) {
            successText.textContent = `Замовлення #${data.id} успішно оформлено! `;
            ordersLink.classList.remove('hidden');
            successDiv.classList.remove('hidden');
            await fetchCart();
        } else {
            errorDiv.textContent = data.error || 'Не вдалося оформити замовлення.';
            errorDiv.classList.remove('hidden');
        }
    } catch (error) {
        console.error('Помилка оформлення замовлення:', error);
        errorDiv.textContent = 'Не вдалося з\'єднатися з сервером.';
        errorDiv.classList.remove('hidden');
    } finally {
        checkoutBtn.disabled = false;
        checkoutBtn.textContent = 'Оформити замовлення';
    }
}