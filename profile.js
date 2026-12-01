const USERS_API_URL = 'http://127.0.0.1:8000/api/auth/users/';
const MY_TICKETS_API_URL = 'http://127.0.0.1:8000/api/tickets/my/';
const TICKET_PDF_BASE_URL = 'http://127.0.0.1:8000/api/tickets/';

function getSeatCategorySuffix(category) {
    if (category === 'vip') return ' (VIP)';
    if (category === 'wheelchair') return ' (Інклюзивне)';
    return '';
}

document.addEventListener('DOMContentLoaded', async () => {
    const accessToken = localStorage.getItem('access_token');
    const container = document.getElementById('profile-container');

    if (!accessToken) {
        window.location.href = 'login.html?next=profile.html';
        return;
    }

    try {
        const parseJwt = (token) => {
            try {
                return JSON.parse(atob(token.split('.')[1]));
            } catch (e) {
                return null;
            }
        };

        const decodedToken = parseJwt(accessToken);
        const userId = decodedToken ? decodedToken.user_id : null;

        if (!userId) {
            throw new Error('Не вдалося отримати ID користувача з токена');
        }

        const response = await apiFetch(`${USERS_API_URL}${userId}/`, {
            method: 'GET',
        });

        if (response.ok) {
            const user = await response.json();

            container.innerHTML = `
                <form id="profile-form" style="display: flex; flex-direction: column; gap: 15px;">
                    <div style="display: flex; flex-direction: column; gap: 5px;">
                        <label style="color: #cbd5e1; font-size: 14px;">Username:</label>
                        <input type="text" id="username" value="${user.username}" disabled style="padding: 10px; background: #1e1b4b; border: 1px solid #4c1d95; color: #94a3b8; border-radius: 6px;">
                    </div>
                    <div style="display: flex; flex-direction: column; gap: 5px;">
                        <label style="color: #cbd5e1; font-size: 14px;">Ім'я:</label>
                        <input type="text" id="first_name" value="${user.first_name || ''}" style="padding: 10px; background: #0f172a; border: 1px solid #7c3aed; color: white; border-radius: 6px;">
                    </div>
                    <div style="display: flex; flex-direction: column; gap: 5px;">
                        <label style="color: #cbd5e1; font-size: 14px;">Прізвище:</label>
                        <input type="text" id="last_name" value="${user.last_name || ''}" style="padding: 10px; background: #0f172a; border: 1px solid #7c3aed; color: white; border-radius: 6px;">
                    </div>
                    <div style="display: flex; flex-direction: column; gap: 5px;">
                        <label style="color: #cbd5e1; font-size: 14px;">Email:</label>
                        <input type="email" id="email" value="${user.email}" style="padding: 10px; background: #0f172a; border: 1px solid #7c3aed; color: white; border-radius: 6px;">
                    </div>
                    
                    <button type="submit" style="margin-top: 10px; background-color: #22c55e; color: white; border: none; padding: 12px; border-radius: 6px; font-weight: bold; cursor: pointer;">Зберегти зміни</button>
                    <div id="update-message" style="font-size: 14px; margin-top: 5px;"></div>
                </form>

                <div class="profile-tickets-section">
                    <h3 class="profile-tickets-title">🎫 Історія купівлі квитків</h3>
                    <div id="tickets-error" class="global-error hidden"></div>
                    <div id="tickets-list-container">
                        <p class="muted-text">Завантаження квитків...</p>
                    </div>
                </div>
            `;

            const form = document.getElementById('profile-form');
            const msgDiv = document.getElementById('update-message');

            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                msgDiv.textContent = 'Зберігаємо...';
                msgDiv.style.color = '#cbd5e1';

                const updatedData = {
                    username: document.getElementById('username').value,
                    first_name: document.getElementById('first_name').value,
                    last_name: document.getElementById('last_name').value,
                    email: document.getElementById('email').value,
                };

                try {
                    const updateResponse = await apiFetch(`${USERS_API_URL}${userId}/`, {
                        method: 'PUT',
                        body: JSON.stringify(updatedData),
                    });

                    if (updateResponse.ok) {
                        msgDiv.textContent = 'Профіль успішно оновлено!';
                        msgDiv.style.color = '#4ade80';
                    } else {
                        const errData = await updateResponse.json();
                        msgDiv.textContent = 'Помилка оновлення: ' + JSON.stringify(errData);
                        msgDiv.style.color = '#ef4444';
                    }
                } catch (err) {
                    msgDiv.textContent = "Помилка з'єднання з сервером.";
                    msgDiv.style.color = '#ef4444';
                }
            });

            await fetchMyTickets();
        } else {
            container.innerHTML = `<p style="color: #ef4444;">Не вдалося завантажити профіль (статус ${response.status}).</p>`;
        }
    } catch (error) {
        console.error(error);
        container.innerHTML = `<p style="color: #ef4444;">Помилка обробки токена або з'єднання.</p>`;
    }

    const logoutBtn = document.getElementById('profile-logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            localStorage.clear();
            window.location.href = 'login.html';
        });
    }
});

async function fetchMyTickets() {
    const listContainer = document.getElementById('tickets-list-container');
    const errorDiv = document.getElementById('tickets-error');

    if (!listContainer) return;

    try {
        const response = await apiFetch(MY_TICKETS_API_URL, { method: 'GET' });
        if (!response.ok) {
            throw new Error(`Помилка завантаження квитків (статус ${response.status})`);
        }

        const tickets = await response.json();
        renderMyTickets(tickets);
    } catch (error) {
        console.error('Помилка завантаження квитків:', error);
        listContainer.textContent = '';
        errorDiv.textContent = 'Не вдалося завантажити ваші квитки. Спробуйте оновити сторінку.';
        errorDiv.classList.remove('hidden');
    }
}

function renderMyTickets(tickets) {
    const listContainer = document.getElementById('tickets-list-container');
    listContainer.textContent = '';

    if (tickets.length === 0) {
        const emptyEl = document.createElement('p');
        emptyEl.className = 'muted-text';
        emptyEl.textContent = 'У вас ще немає куплених квитків.';
        listContainer.appendChild(emptyEl);
        return;
    }

    tickets.forEach((ticket) => {
        const card = document.createElement('div');
        card.className = 'profile-ticket-card';

        const info = document.createElement('div');
        info.className = 'profile-ticket-info';

        const title = document.createElement('h4');
        const link = document.createElement('a');
        link.className = 'event-link';
        link.href = `event.html?id=${ticket.event.id}`;
        link.textContent = ticket.event.title;
        title.appendChild(link);

        const metaEl = document.createElement('p');
        metaEl.className = 'profile-ticket-meta';
        const formattedEventDate = new Date(ticket.event.date).toLocaleString('uk-UA', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
        metaEl.textContent = `Квиток №${ticket.id} • Замовлення №${ticket.order_id} • 📅 ${formattedEventDate}`;

        const seatEl = document.createElement('p');
        seatEl.className = 'profile-ticket-seat';
        if (ticket.seat) {
            const sectorText = ticket.seat.sector ? `Сектор ${ticket.seat.sector}, ` : '';
            const categoryText = getSeatCategorySuffix(ticket.seat.category);
            seatEl.textContent = `💺 ${sectorText}Ряд ${ticket.seat.row}, Місце ${ticket.seat.number}${categoryText} • ${Number(ticket.seat.price).toFixed(2)} грн`;
        } else {
            seatEl.textContent = `🎟️ Вільна зона • ${Number(ticket.event.price).toFixed(2)} грн`;
        }

        info.appendChild(title);
        info.appendChild(metaEl);
        info.appendChild(seatEl);

        const actions = document.createElement('div');
        actions.className = 'profile-ticket-actions';

        const pdfBtn = document.createElement('button');
        pdfBtn.type = 'button';
        pdfBtn.className = 'download-pdf-btn';
        pdfBtn.textContent = '📄 Завантажити PDF';
        pdfBtn.addEventListener('click', () => downloadTicketPdf(ticket.id, pdfBtn));

        actions.appendChild(pdfBtn);
        card.appendChild(info);
        card.appendChild(actions);
        listContainer.appendChild(card);
    });
}

async function downloadTicketPdf(ticketId, button) {
    const errorDiv = document.getElementById('tickets-error');
    errorDiv.classList.add('hidden');

    const originalText = button.textContent;
    button.disabled = true;
    button.textContent = 'Генерація...';

    try {
        const response = await apiFetch(`${TICKET_PDF_BASE_URL}${ticketId}/pdf/`, {
            method: 'GET',
        });

        if (!response.ok) {
            throw new Error(`Помилка завантаження PDF (статус ${response.status})`);
        }

        const blob = await response.blob();
        const blobUrl = window.URL.createObjectURL(blob);

        const tempLink = document.createElement('a');
        tempLink.href = blobUrl;
        tempLink.download = `eventify_ticket_${ticketId}.pdf`;
        document.body.appendChild(tempLink);
        tempLink.click();
        tempLink.remove();

        setTimeout(() => window.URL.revokeObjectURL(blobUrl), 1000);
    } catch (error) {
        console.error('Помилка завантаження PDF:', error);
        errorDiv.textContent = `Не вдалося завантажити PDF для квитка №${ticketId}.`;
        errorDiv.classList.remove('hidden');
    } finally {
        button.disabled = false;
        button.textContent = originalText;
    }
}