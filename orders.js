const ORDERS_API_URL = 'http://127.0.0.1:8000/api/orders/';

document.addEventListener('DOMContentLoaded', () => {
    const accessToken = localStorage.getItem('access_token');
    if (!accessToken) {
        window.location.href = 'login.html?next=orders.html';
        return;
    }
    fetchOrders();
});

function getSeatCategorySuffix(category) {
    if (category === 'vip') return ' (VIP)';
    if (category === 'wheelchair') return ' (Інклюзивне)';
    return '';
}

async function fetchOrders() {
    const container = document.getElementById('orders-container');
    const errorDiv = document.getElementById('orders-error');

    try {
        const response = await apiFetch(ORDERS_API_URL, { method: 'GET' });
        if (!response.ok) {
            throw new Error(`Помилка завантаження замовлень (статус ${response.status})`);
        }
        const orders = await response.json();
        renderOrders(orders);
    } catch (error) {
        console.error('Помилка:', error);
        container.textContent = '';
        errorDiv.textContent = 'Не вдалося завантажити історію замовлень. Спробуйте оновити сторінку.';
        errorDiv.classList.remove('hidden');
    }
}

function renderOrders(orders) {
    const container = document.getElementById('orders-container');
    container.textContent = '';

    if (orders.length === 0) {
        const emptyText = document.createElement('p');
        emptyText.className = 'cart-empty-text';
        emptyText.textContent = 'У вас ще немає оформлених замовлень.';

        const eventsLink = document.createElement('a');
        eventsLink.href = 'index.html';
        eventsLink.className = 'buy-ticket-btn card-btn-link';
        eventsLink.textContent = 'Перейти до подій';

        container.appendChild(emptyText);
        container.appendChild(eventsLink);
        return;
    }

    orders.forEach(order => {
        const createdDate = new Date(order.created_at).toLocaleString('uk-UA', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });

        const card = document.createElement('div');
        card.className = 'order-card';

        const header = document.createElement('div');
        header.className = 'order-header';

        const numberEl = document.createElement('strong');
        numberEl.className = 'order-number';
        numberEl.textContent = `Замовлення #${order.id}`;

        const dateEl = document.createElement('span');
        dateEl.className = 'order-date';
        dateEl.textContent = `📅 ${createdDate}`;

        header.appendChild(numberEl);
        header.appendChild(dateEl);

        const itemsList = document.createElement('div');
        itemsList.className = 'order-items-list';

        order.items.forEach(item => {
            const row = document.createElement('div');
            row.className = 'order-item-row';

            const link = document.createElement('a');
            link.className = 'event-link';
            link.href = `event.html?id=${item.event.id}`;
            link.textContent = item.event.title;

            const subtotal = Number(item.subtotal).toFixed(2);
            const details = document.createElement('span');
            details.className = 'order-item-details';

            if (item.seat) {
                const sectorText = item.seat.sector ? `${item.seat.sector}, ` : '';
                const categoryText = getSeatCategorySuffix(item.seat.category);
                details.textContent = ` — ${sectorText}Ряд ${item.seat.row}, Місце ${item.seat.number}${categoryText} • ${subtotal} грн`;
            } else {
                details.textContent = ` — ${item.amount} шт. × ${item.price} грн = ${subtotal} грн`;
            }

            row.appendChild(link);
            row.appendChild(details);
            itemsList.appendChild(row);
        });

        const footer = document.createElement('div');
        footer.className = 'order-footer';
        footer.textContent = 'Разом сплачено: ';

        const totalEl = document.createElement('strong');
        totalEl.className = 'order-total';
        totalEl.textContent = `${Number(order.total_price).toFixed(2)} грн`;
        footer.appendChild(totalEl);

        card.appendChild(header);
        card.appendChild(itemsList);
        card.appendChild(footer);
        container.appendChild(card);
    });
}