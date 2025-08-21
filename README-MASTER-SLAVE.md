# Blockchain Master-Slave Node System

This blockchain implementation now supports a master-slave node architecture with real-time WebSocket communication for distributed mining and wallet synchronization.

## 🏗️ Architecture Overview

### Master Node
- Acts as the primary blockchain node
- Maintains the authoritative blockchain state
- Provides API endpoints for slave nodes to synchronize
- Participates in mining operations

### Slave Nodes
- Connect to and synchronize with the master node
- Automatically sync blocks and wallets from master
- Participate in distributed mining
- Notify other nodes when nonce is found

## 🚀 Quick Start

### Running as Master Node

1. Copy the master environment configuration:
```bash
cp .env.master.example .env
```

2. Start the master node:
```bash
npm run dev
```

The master node will run on `http://localhost:3000`

### Running as Slave Node

1. Ensure the master node is running first
2. Copy the slave environment configuration:
```bash
cp .env.slave.example .env.slave
```

3. Start the slave node with the slave configuration:
```bash
NODE_MODE=SLAVE PORT=3001 MASTER_HOST=http://localhost:3000 npm run dev
```

The slave node will run on `http://localhost:3001`

## 🔧 Configuration

### Environment Variables

#### Master Node (.env.master.example)
```env
NODE_MODE=MASTER
PORT=3000
DIFFICULTY=2
DATABASE_URL=./master-blockchain.db
```

#### Slave Node (.env.slave.example)
```env
NODE_MODE=SLAVE
PORT=3001
MASTER_HOST=http://localhost:3000
DIFFICULTY=2
DATABASE_URL=./slave-blockchain.db
SYNC_INTERVAL=30000
```

### Key Configuration Options

- `NODE_MODE`: Set to `MASTER` or `SLAVE`
- `PORT`: Port number for the node
- `MASTER_HOST`: URL of the master node (required for slaves)
- `DIFFICULTY`: Mining difficulty level
- `DATABASE_URL`: SQLite database file path
- `SYNC_INTERVAL`: How often slaves sync with master (milliseconds)

## 🌐 Real-time Features

### WebSocket Events

The system broadcasts the following real-time events:

#### Block Events
- `BLOCK_CREATED`: When a new block is created
- `MINING_STARTED`: When mining begins
- `MINING_PROGRESS`: Mining progress updates
- `MINING_COMPLETED`: When mining is completed
- `BLOCK_MINED`: When a block is successfully mined
- `NONCE_FOUND`: When any node finds a valid nonce

#### Wallet Events
- `WALLET_CREATED`: When a new wallet is created

#### Node Events
- `NODE_SYNC`: Node synchronization status
- `NODE_INFO`: Node configuration information

### Frontend Integration

The dashboard now includes:

1. **Real-time Status Bar**: Shows connection status and node mode
2. **Mining Status Indicator**: Displays active mining operations
3. **Live Activity Feed**: Real-time network activity log
4. **Toast Notifications**: Pop-up notifications for important events

## ⛏️ Mining Coordination

### Distributed Mining Process

1. When a transaction is submitted, a block is created
2. All nodes (master and slaves) participate in mining
3. Each node increments nonces independently
4. When any node finds a valid nonce:
   - It broadcasts `NONCE_FOUND` event
   - All other nodes stop mining that block
   - The successful block is saved and synchronized

### Mining Competition

- All nodes compete to find the nonce
- First node to find valid nonce wins
- Other nodes automatically accept and sync the result
- Prevents duplicate work and ensures consistency

## 🔄 Synchronization

### Automatic Sync Process

Slave nodes automatically:

1. **Initial Sync**: Download all blocks and wallets from master on startup
2. **Periodic Sync**: Check for new data every 30 seconds (configurable)
3. **Real-time Updates**: Receive WebSocket notifications for immediate updates

### Data Synchronization

- **Blocks**: Full blockchain state including transactions and mining data
- **Wallets**: Wallet addresses, public keys, and balances
- **Real-time Events**: Live notifications for mining and transactions

## 📱 Frontend Dashboard

### New UI Components

1. **Status Indicators**:
   - WebSocket connection status
   - Node mode (MASTER/SLAVE)
   - Live indicator

2. **Mining Monitor**:
   - Active mining status
   - Current block being mined
   - Nonce progress counter

3. **Activity Feed**:
   - Real-time network events
   - Block creation/mining notifications
   - Wallet creation alerts
   - Node synchronization status

4. **Toast Notifications**:
   - Success/error messages
   - Mining completion alerts
   - Network status updates

## 🛠️ Development

### Running Multiple Nodes

To test the master-slave functionality locally:

1. **Terminal 1 - Master Node**:
```bash
NODE_MODE=MASTER PORT=3000 npm run dev
```

2. **Terminal 2 - Slave Node 1**:
```bash
NODE_MODE=SLAVE PORT=3001 MASTER_HOST=http://localhost:3000 npm run dev
```

3. **Terminal 3 - Slave Node 2**:
```bash
NODE_MODE=SLAVE PORT=3002 MASTER_HOST=http://localhost:3000 npm run dev
```

### Testing the System

1. Open multiple browser tabs:
   - Master: `http://localhost:3000`
   - Slave 1: `http://localhost:3001`
   - Slave 2: `http://localhost:3002`

2. Create wallets and transactions on any node
3. Watch real-time synchronization across all nodes
4. Observe distributed mining in action

## 🔒 Security Considerations

- Private keys are stored for synchronization purposes
- In production, implement proper key management
- Consider encrypted communication between nodes
- Implement authentication for node-to-node communication

## 📋 API Endpoints

### Master Node Endpoints

- `GET /api/blocks` - Get all blocks
- `GET /api/wallets` - Get all wallets
- `POST /api/blocks` - Create new transaction
- `POST /api/wallets` - Create new wallet

### WebSocket Events

Connect to `ws://localhost:PORT` to receive real-time events.

## 🚨 Troubleshooting

### Common Issues

1. **Slave can't connect to master**:
   - Check master node is running
   - Verify `MASTER_HOST` URL is correct
   - Check firewall/network settings

2. **Synchronization fails**:
   - Check network connectivity
   - Verify API endpoints are accessible
   - Check logs for specific error messages

3. **WebSocket connection issues**:
   - Refresh browser page
   - Check WebSocket server status in logs
   - Verify port configurations

### Debug Mode

Enable detailed logging by setting:
```env
DEBUG=true
LOG_LEVEL=debug
```

## 🤝 Contributing

When contributing to the master-slave functionality:

1. Test with multiple nodes
2. Verify real-time synchronization
3. Check WebSocket event handling
4. Test mining coordination
5. Ensure UI updates correctly

---

## 📝 Features Implemented

✅ **Master-Slave Architecture**
✅ **Real-time WebSocket Communication**
✅ **Distributed Mining Coordination**
✅ **Automatic Node Synchronization**
✅ **Wallet Creation Notifications**
✅ **Live Dashboard Updates**
✅ **Mining Progress Tracking**
✅ **Network Activity Feed**
✅ **Toast Notifications**
✅ **Multi-node Testing Support**

The system now provides a complete distributed blockchain experience with real-time coordination and seamless node management!
