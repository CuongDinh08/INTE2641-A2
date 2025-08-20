# Blockchain Wallet Web Interface

This is a complete web interface for the blockchain wallet system that provides a user-friendly way to interact with the blockchain API.

## Features

### 🏠 Welcome Page (`/`)
- Beautiful landing page with introduction to the blockchain wallet system
- Clear navigation to login page
- Overview of system features

### 🔐 Login Page (`/login.html`)
- **Login with Private Key**: Upload your existing `privateKey.pem` file to access your wallet
- **Create New Wallet**: Create a new wallet with initial balance
- **Private Key Download**: Automatically download private key when creating new wallet
- **Secure Authentication**: Uses token-based authentication

### 📊 Dashboard (`/dashboard.html`)
- **Wallet Information**: View your current balance and wallet address
- **Create Transactions**: Send coins to other wallet addresses
- **Blockchain Explorer**: View all blocks in the blockchain with detailed information
- **All Wallets**: View all wallets in the system
- **Real-time Updates**: Auto-refresh functionality
- **Secure Logout**: Clear session and redirect to login

## How to Use

### 1. Starting the Application

```bash
# Install dependencies
pnpm install

# Build the project
pnpm run build

# Start the development server
pnpm run dev
```

The server will start on `http://localhost:3050`.

### 2. Creating a New Wallet

1. Visit `http://localhost:3050`
2. Click "Login to Wallet"
3. Click "Create New Wallet"
4. Enter an initial balance (e.g., 100)
5. Click "Create Wallet"
6. **Important**: Download the private key file when prompted
7. Save the `privateKey.pem` file securely
8. Click "Proceed to Login"

### 3. Logging In

1. Click "Upload Private Key File"
2. Select your `privateKey.pem` file
3. Click "Login"
4. You'll be redirected to the dashboard

### 4. Using the Dashboard

#### View Wallet Information
- Your current balance is displayed prominently
- Your wallet address is shown for reference

#### Create a Transaction
1. Enter the recipient's wallet address
2. Enter the amount to send
3. Click "Send Transaction"
4. The transaction will be processed and added to the blockchain

#### Explore the Blockchain
- View all blocks in chronological order
- See detailed information for each block:
  - Block ID and timestamp
  - Previous hash and current hash
  - Merkle root and nonce
  - Difficulty and transaction data

#### View All Wallets
- See all wallets in the system
- View addresses and balances
- Useful for finding addresses to send transactions to

## API Endpoints Used

The web interface interacts with these API endpoints:

- `POST /api/wallets` - Create new wallet
- `POST /api/wallets/authenticate` - Authenticate with private key
- `GET /api/wallets/:address` - Get specific wallet information
- `GET /api/wallets` - Get all wallets
- `GET /api/blocks` - Get all blocks
- `POST /api/blocks` - Create new transaction

## Security Features

- **Token-based Authentication**: Secure session management
- **Private Key Validation**: Only valid PEM files are accepted
- **Input Validation**: All form inputs are validated
- **Error Handling**: Comprehensive error messages
- **Auto-logout**: Session expires on token invalidity

## File Structure

```
public/
├── index.html          # Welcome page
├── login.html          # Login and wallet creation
├── dashboard.html      # Main dashboard
├── styles.css          # Unified styling
├── login.js           # Login functionality
└── dashboard.js       # Dashboard functionality
```

## Responsive Design

The interface is fully responsive and works on:
- Desktop computers
- Tablets
- Mobile phones

## Browser Compatibility

Supports all modern browsers:
- Chrome 60+
- Firefox 55+
- Safari 12+
- Edge 79+

## Development Notes

- Uses vanilla JavaScript (ES6+)
- Modern CSS with Flexbox and Grid
- LocalStorage for session management
- Fetch API for HTTP requests
- File API for private key upload
- Blob API for private key download

## Troubleshooting

### Common Issues

1. **"Authentication failed"**
   - Ensure you're using the correct privateKey.pem file
   - Make sure the file is not corrupted

2. **"Network error"**
   - Check if the server is running on port 3050
   - Verify your internet connection

3. **"Transaction failed"**
   - Ensure you have sufficient balance
   - Verify the recipient address is correct
   - Check that you're not sending to your own address

4. **Private key download not working**
   - Check browser download settings
   - Ensure pop-ups are not blocked

### Support

If you encounter any issues:
1. Check the browser console for error messages
2. Verify the server is running and accessible
3. Ensure all API endpoints are functioning correctly

## Future Enhancements

Potential improvements:
- QR code support for wallet addresses
- Transaction history filtering
- Export wallet data
- Multi-language support
- Dark mode theme
- Mobile app version
