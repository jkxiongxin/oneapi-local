// Simple test to check transform service import
try {
  const { TransformService } = require('./dist/services/transform.js');
  console.log('TransformService imported successfully:', !!TransformService);
  
  const service = new TransformService();
  console.log('TransformService instantiated successfully:', !!service);
  
  console.log('Available methods:', Object.getOwnPropertyNames(Object.getPrototypeOf(service)));
} catch (error) {
  console.error('Error importing TransformService:', error.message);
  console.error('Stack:', error.stack);
}
