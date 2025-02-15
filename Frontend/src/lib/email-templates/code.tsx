import { Html, Text } from '@react-email/components'
import * as React from 'react'

export default function Code({ code }: { code: string }) {
  return (
    <Html>
      <Text>Your code is {code}</Text>
    </Html>
  )
}
