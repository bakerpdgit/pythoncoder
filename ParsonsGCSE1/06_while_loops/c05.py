valid = False
while not valid:
    number = input("Enter a whole number from 1 to 5: ")
    if number.isdigit() and int(number) >= 1 and int(number) <= 5:
        valid = True
    else:
        print("Invalid")
print("The next number is " + str(int(number) + 1))
    if number.isdigit() and int(number) > 1 and int(number) < 5: #distractor
