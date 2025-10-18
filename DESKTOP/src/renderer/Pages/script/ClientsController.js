console.log("ClientController.js is loaded!");

class ClientController {
    constructor() {
        this.clients = [];
        window.clientsController = this;
        this.loadClients();
    }

    async loadClients() {
        try {
            const data = await fetchApprovedEvents('clients');
            this.clients = data.events || [];
            this.displayClients();
        } catch (error) {
            showNotification("Failed to load clients", "error");
        }
    }

    displayClients() {
        const clientsTbody = document.getElementById('clients-tbody');
        if (!clientsTbody) {
            return;
        }

        clientsTbody.innerHTML = this.clients.map(client => `
            <tr>
                <td>${client.client_name}</td>
                <td>${client.client_email || 'Not provided'}</td>
                <td>${client.client_phone || 'Not provided'}</td>
                <td>${client.event_type}</td>
                <td>${this.formatDate(client.submitted_at)}</td>
            </tr>
        `).join('');
    }

    formatDate(dateString) {
        if (!dateString) return 'Date not set';
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    }
}

const clientsController = new ClientController();