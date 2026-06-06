export class AuthResponseDto {
  accessToken!: string;
  refreshToken!: string;
  user!: {
    id: string;
    email: string;
    name: string;
    role: string;
    mustChangePassword: boolean;
  };
}

export class RefreshResponseDto {
  accessToken!: string;
  refreshToken!: string;
}
