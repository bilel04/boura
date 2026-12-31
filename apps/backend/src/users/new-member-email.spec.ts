import { Logger } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Repository } from 'typeorm';
import { SessionsService } from '../auth/sessions.service';
import { EmailService } from '../email/email.service';
import { CreateUserDto } from './dto/create-user.dto';
import { Role, User } from './entities/user.entity';
import { ReauthService } from '../auth/reauth.service';
import { UsersService } from './users.service';

const dto = { email: 'amel@boura.tn', password: 'Secret-de-Amel-1', name: 'Amel', role: Role.COURIER };

describe('E-mail d’accès à la création d’un compte', () => {
  const sendNewMember = jest.fn();
  const save = jest.fn<Partial<User>, [Partial<User>]>();
  let saved: Partial<User>;
  let service: UsersService;
  let log: jest.SpyInstance;

  beforeEach(() => {
    jest.resetAllMocks();
    log = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    // Comme la base : un compte est actif sauf mention contraire
    save.mockImplementation((user: Partial<User>) => (saved = { ...user, isActive: user.isActive ?? true, id: 'u-1' }));
    const repository = {
      create: (user: Partial<User>) => user,
      save,
      // La première lecture cherche un doublon, la suivante relit le compte créé
      findOne: jest.fn().mockResolvedValueOnce(null).mockImplementation(() => saved),
    };
    service = new UsersService(
      repository as unknown as Repository<User>,
      {} as SessionsService,
      { sendNewMember } as unknown as EmailService,
      {} as ReauthService,
    );
  });

  afterEach(() => log.mockRestore());

  it('envoie ses accès au compte créé', async () => {
    await expect(service.create(dto, 'admin')).resolves.toMatchObject({ accessEmailSent: true });

    expect(sendNewMember).toHaveBeenCalledWith(expect.objectContaining({ id: 'u-1', email: dto.email }), dto.password);
    expect(save.mock.calls[0][0]).not.toHaveProperty('password', dto.password);
  });

  it('garde le compte quand l’envoi échoue, sans écrire le mot de passe au journal', async () => {
    const error = new Error(`refusé : ${dto.password}`);
    error.name = 'validation_error';
    sendNewMember.mockRejectedValue(error);

    await expect(service.create(dto, 'admin')).resolves.toMatchObject({ id: 'u-1', accessEmailSent: false });
    expect(log.mock.calls).toEqual([['E-mail d\'accès non envoyé, compte u-1 : validation_error']]);
  });

  it.each([
    ['désactivé', { isActive: false }],
    ['dont l’accès est terminé', { accessEndsOn: '2020-01-01' }],
  ])('n’écrit pas à un compte %s', async (_, closed) => {
    await expect(service.create({ ...dto, ...closed }, 'admin')).resolves.toMatchObject({ accessEmailSent: false });

    expect(sendNewMember).not.toHaveBeenCalled();
  });

  it.each(['&', '<', '>', '"'])('refuse un mot de passe provisoire contenant %s', async (character) => {
    const errors = await validate(plainToInstance(CreateUserDto, { ...dto, password: `Secret-de-Amel-1${character}` }));
    expect(errors.map((error) => error.property)).toEqual(['password']);
  });
});
