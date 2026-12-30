const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Usuario = sequelize.define('Usuario', {
  id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
  username: { type: DataTypes.STRING(50), allowNull: false, unique: true },
  email: { type: DataTypes.STRING(100), allowNull: false, unique: true },
  password_hash: { type: DataTypes.STRING(255), allowNull: true },
  foto_perfil: { type: DataTypes.STRING(500), allowNull: true },
  biografia: { type: DataTypes.TEXT, allowNull: true },
  rango_edad: { type: DataTypes.ENUM('menor_18', '18_25', '26_35', '36_mas'), allowNull: false },
  usa_microfono: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  modo_juego: { type: DataTypes.ENUM('competitivo', 'casual', 'ambos'), allowNull: false, defaultValue: 'ambos' },
  estado: { 
    type: DataTypes.ENUM('conectado', 'ausente', 'desconectado'), 
    defaultValue: 'desconectado', 
    allowNull: false 
  },
  es_premium: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  rol: { type: DataTypes.ENUM('usuario', 'admin'), allowNull: false, defaultValue: 'usuario' },
  suspendido: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  verificado: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  bloqueado: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  motivo_bloqueo: {
    type: DataTypes.STRING,
    allowNull: true
  },
  fecha_nacimiento: {
    type: DataTypes.DATEONLY,
    allowNull: true
  },
  stripe_subscription_id: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  stripe_customer_id: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  cancel_at_period_end: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
  push_token: {
    type: DataTypes.STRING(255),
    allowNull: true,
    defaultValue: null
  },
  suspendidoHasta: {
    type: DataTypes.DATE,
    allowNull: true,
    defaultValue: null,
    field: 'suspendido_hasta'
  },
  idioma_juego: { 
    type: DataTypes.ENUM('es', 'en', 'ambos'), 
    allowNull: false, 
    defaultValue: 'es' 
  },
}, {
  tableName: 'usuarios',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = Usuario;