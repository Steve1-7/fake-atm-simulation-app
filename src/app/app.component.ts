import { Component, signal, computed, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

interface Transaction {
  type: 'Deposit' | 'Withdraw';
  amount: number;
  date: Date;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent {
  // --- Auth & View State ---
  isLoggedIn = signal(false);
  currentView = signal<'atm' | 'settings'>('atm');
  correctPin = signal('1234');
  enteredPin = signal('');
  loginError = signal('');
  newPin = signal('');

  // --- Banking State ---
  balance = signal(1000);
  amount = signal<number | null>(null);
  statusMessage = signal('Welcome to Angular Bank');
  history = signal<Transaction[]>([]);
  
  // --- Features: Limits & Tiers ---
  dailyLimit = signal(500);
  withdrawnToday = signal(0);
  userTier = computed(() => {
    const b = this.balance();
    if (b > 5000) return 'Platinum';
    if (b > 1000) return 'Gold';
    return 'Basic';
  });

  constructor() {
    // Feature 4: Load from LocalStorage
    const saved = localStorage.getItem('atm_data');
    if (saved) {
      const data = JSON.parse(saved);
      this.balance.set(data.balance);
      this.correctPin.set(data.pin || '1234');
    }

    // Auto-save on changes
    effect(() => {
      localStorage.setItem('atm_data', JSON.stringify({
        balance: this.balance(),
        pin: this.correctPin()
      }));
    });
  }

  login() {
    if (this.enteredPin() === this.correctPin()) {
      this.isLoggedIn.set(true);
      this.loginError.set('');
      this.playSound('https://www.soundjay.com/buttons/button-16.mp3');
    } else {
      this.loginError.set('Invalid PIN. Hint: 1234');
      this.enteredPin.set('');
    }
  }

  deposit() {
    const val = this.amount();
    if (val && val > 0) {
      this.balance.update(b => b + val);
      this.addHistory('Deposit', val);
      this.statusMessage.set(`Deposited $${val}`);
      this.amount.set(null);
    }
  }

  withdraw() {
    const val = this.amount();
    if (!val || val <= 0) return;

    if (this.withdrawnToday() + val > this.dailyLimit()) {
      this.statusMessage.set('Daily limit ($500) exceeded!');
      return;
    }

    if (val <= this.balance()) {
      this.balance.update(b => b - val);
      this.withdrawnToday.update(w => w + val);
      this.addHistory('Withdraw', val);
      this.statusMessage.set(`Withdrew $${val}`);
      this.amount.set(null);
      this.playSound('https://www.soundjay.com/free-music/cash-register-fake-8.mp3');
    } else {
      this.statusMessage.set('Insufficient funds!');
    }
  }

  fastCash(val: number) {
    this.amount.set(val);
    this.withdraw();
  }

  changePin() {
    if (this.newPin().length === 4) {
      this.correctPin.set(this.newPin());
      this.statusMessage.set('PIN updated successfully!');
      this.newPin.set('');
      this.currentView.set('atm');
    }
  }

  downloadReceipt() {
    const lastTx = this.history()[0];
    if (!lastTx) return;
    const content = `ANGULAR ATM RECEIPT\nDate: ${lastTx.date.toLocaleString()}\nType: ${lastTx.type}\nAmount: $${lastTx.amount}\nNew Balance: $${this.balance()}\nTier: ${this.userTier()}`;
    const blob = new Blob([content], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'receipt.txt';
    a.click();
  }

  private addHistory(type: 'Deposit' | 'Withdraw', amount: number) {
    this.history.update(h => [{ type, amount, date: new Date() }, ...h]);
  }

  private playSound(url: string) {
    new Audio(url).play().catch(() => {});
  }

  logout() {
    this.isLoggedIn.set(false);
    this.enteredPin.set('');
    this.currentView.set('atm');
  }
}