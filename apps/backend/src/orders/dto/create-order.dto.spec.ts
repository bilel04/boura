import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DeliveryType } from '../entities/order.entity';
import { CreateDraftOrderDto } from './create-draft.dto';
import { CreateOrderDto } from './create-order.dto';

const errorsOn = async (dto: typeof CreateOrderDto | typeof CreateDraftOrderDto, recipientName: unknown) =>
  (await validate(plainToInstance(dto, {
    isGift: true, deliveryType: DeliveryType.MAGASIN, recipientName,
  }))).map(({ property }) => property);

describe('nom du destinataire d’un cadeau en retrait', () => {
  it.each([CreateOrderDto, CreateDraftOrderDto])('est facultatif, mais validé s’il est donné (%p)', async (dto) => {
    expect(await errorsOn(dto, undefined)).not.toContain('recipientName');
    expect(await errorsOn(dto, 'Salma')).not.toContain('recipientName');
    expect(await errorsOn(dto, 'x'.repeat(101))).toContain('recipientName');
    expect(await errorsOn(dto, { nom: 'Salma' })).toContain('recipientName');
  });
});
