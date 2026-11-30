const ORDERS_API_URL = 'http://127.0.0.1:8000/api/orders/';

document.addEventListener('DOMContentLoaded', () => {
    const accessToken = localStorage.getItem('access_token');
    if (!accessToken) {
        window.location.href = 'login.html?next=orders.html';
        return;
    }
    fetchOrders();
});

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
        const emptyTemplate = document.getElementById('orders-empty-template');
        container.appendChild(emptyTemplate.content.cloneNode(true));
        return;
    }

    const cardTemplate = document.getElementById('order-card-template');
    const itemTemplate = document.getElementById('order-item-template');

    orders.forEach(order => {
        const createdDate = new Date(order.created_at).toLocaleString('uk-UA', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });

        const card = cardTemplate.content.cloneNode(true);
        card.querySelector('.order-number').textContent = `Замовлення #${order.id}`;
        card.querySelector('.order-date').textContent = `📅 ${createdDate}`;

        const itemsList = card.querySelector('.order-items-list');

        order.items.forEach(item => {
            const row = itemTemplate.content.cloneNode(true);

            const link = row.querySelector('.event-link');
            link.href = `event.html?id=${item.event.id}`;
            link.textContent = item.event.title;

            const subtotal = Number(item.subtotal).toFixed(2);
            const details = row.querySelector('.order-item-details');

            if (item.seat) {
                const sectorText = item.seat.sector ? `${item.seat.sector}, ` : '';
                const catText = item.seat.category === 'vip'
                    ? ' (VIP)'
                    : item.seat.category === 'wheelchair'
                    ? ' (Інклюзивне)'
                    : '';
                details.textContent = ` — ${sectorText}Ряд ${item.seat.row}, Місце ${item.seat.number}${catText} • ${subtotal} грн`;
            } else {
                details.textContent = ` — ${item.amount} шт. × ${item.price} грн = ${subtotal} грн`;
            }

            itemsList.appendChild(row);
        });

        const totalFormatted = Number(order.total_price).toFixed(2);
        card.querySelector('.order-total').textContent = `${totalFormatted} грн`;

        container.appendChild(card);
    });
}