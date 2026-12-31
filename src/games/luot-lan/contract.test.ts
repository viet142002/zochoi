import { checkGameContract } from '../../core/testing/contract';
import { definition } from './definition';

checkGameContract(definition, { mount: false }); // happy-dom không có WebGL; vòng đời kiểm ở index.test.ts và e2e
